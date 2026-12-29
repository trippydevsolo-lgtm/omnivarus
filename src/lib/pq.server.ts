// Server-only: runs a post-quantum readiness scan of one repository and stores the result.
import type { Json } from "@/integrations/supabase/types";
import {
  classifyDependency,
  PQC_FAMILIES,
  pqScore,
  RESCAN_AFTER_HOURS,
  storedScore,
  VULNERABLE_FAMILIES,
  type CodeSignal,
  type CryptoDep,
  type ScanResult,
} from "./pq";
import { flagsFor, gh, loadRepo, publicDb, saveFlags } from "./radar.server";

const SCAN_GAP_SECONDS = 65; // nine code searches per scan against GitHub's 10-per-minute limit
const RESCAN_AFTER_MS = RESCAN_AFTER_HOURS * 3_600_000;

type Sbom = {
  sbom: { packages: { externalRefs?: { referenceType: string; referenceLocator: string }[] }[] };
};
type CodeSearch = { total_count: number };
type Advisory = { severity: string | null; state: string };

export type ScanOutcome =
  | {
      status: "done" | "cached";
      score: number | null;
      result: ScanResult;
      scannedAt: string;
      fullName: string;
    }
  | {
      // Some code searches failed, so the complete earlier report was kept and not re-dated.
      status: "kept";
      score: number | null;
      result: ScanResult;
      scannedAt: string;
      fullName: string;
      failedSearches: number;
      /** True when the scan budget ran out before every request answered. */
      timedOut?: boolean;
    }
  | { status: "busy" | "not_found" | "limited" };

/**
 * Every GitHub and OSV request of one scan shares this budget. A request with no time limit (a big
 * repo's SBOM, a slow OSV batch) could hang until the background run was killed, with nothing saved
 * or reported: most likely why three scheduled scans on 29 Dec were cut off. Past the budget the scan stops,
 * keeps any complete earlier report and says so.
 */
export const SCAN_BUDGET_MS = 15_000;

/** A request cut off by the scan budget counts as a failed answer, never as an empty one. */
export async function withinBudget<T>(work: Promise<T | null>): Promise<T | null> {
  try {
    return await work;
  } catch {
    return null;
  }
}

/** Code searches in flight at once: fast enough to finish well inside a scheduled run, gentle enough for GitHub's burst limits. */
export const SEARCH_CONCURRENCY = 3;

/** Runs `work` over `items` with at most `limit` in flight, keeping results in input order. */
export async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, lane));
  return out;
}

export async function readScan(owner: string, name: string) {
  const db = publicDb();
  const cols = "full_name, score, result, scanned_at";
  const full = `${owner}/${name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
  let { data, error } = await db
    .from("pq_scans")
    .select(cols)
    .ilike("full_name", full)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) {
    // A repo that moved or was renamed keeps its report: look the old name up.
    const { data: alias, error: aliasError } = await db
      .from("repo_aliases")
      .select("repo_id")
      .eq("old_name", `${owner}/${name}`.toLowerCase())
      .maybeSingle();
    if (aliasError) throw new Error(aliasError.message);
    if (alias) {
      ({ data, error } = await db
        .from("pq_scans")
        .select(cols)
        .eq("repo_id", alias.repo_id)
        .maybeSingle());
      if (error) throw new Error(error.message);
    }
  }
  if (!data) return null;
  return {
    fullName: data.full_name,
    score: storedScore(data.result, data.score),
    result: data.result as unknown as ScanResult,
    scannedAt: data.scanned_at,
  };
}

export async function runScan(
  owner: string,
  name: string,
  allowAdd: () => boolean = () => true,
  budgetMs: number = SCAN_BUDGET_MS,
): Promise<ScanOutcome> {
  // Only reached through startScan, which requires sign-in, so a new name may be added, within
  // the same hourly cap as "Add repo".
  let repo = await loadRepo(owner, name);
  if (!repo) {
    if (!allowAdd()) return { status: "limited" };
    repo = await loadRepo(owner, name, { addUnknown: true });
  }
  if (!repo) return { status: "not_found" };
  const existing = await readScan(repo.owner, repo.name);
  if (existing && Date.now() - new Date(existing.scannedAt).getTime() < RESCAN_AFTER_MS) {
    return { status: "cached", ...existing };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claimed } = await supabaseAdmin.rpc("claim_scan", {
    min_gap_seconds: SCAN_GAP_SECONDS,
  });
  if (!claimed) return { status: "busy" };

  const full = repo.full_name;
  const budget = AbortSignal.timeout(budgetMs);
  const searchTerm = (term: string) =>
    withinBudget(
      gh<CodeSearch>(
        `/search/code?q=${encodeURIComponent(`${term} repo:${full}`)}&per_page=1`,
        undefined,
        budget,
      ),
    );
  // A family's hit count is its best single term, so a file matching two terms is not counted twice.
  // Code search allows 10 requests a minute for the whole app; one scan makes nine, and the shared
  // scan gap keeps scans a minute apart. Up to three run at once so a scan ends in seconds, not tens.
  const families = [...VULNERABLE_FAMILIES, ...PQC_FAMILIES];
  const terms = families.flatMap((f) => f.terms.map((term) => ({ id: f.id, term })));
  const [sbom, advisories, answers] = await Promise.all([
    withinBudget(gh<Sbom>(`/repos/${full}/dependency-graph/sbom`, undefined, budget)),
    withinBudget(
      gh<Advisory[]>(`/repos/${full}/security-advisories?per_page=20`, undefined, budget),
    ),
    mapLimited(terms, SEARCH_CONCURRENCY, (t) => searchTerm(t.term)),
  ]);
  const failedSearches = answers.filter((a) => a === null).length;
  const signal = (f: (typeof families)[number]): CodeSignal | null => {
    const mine = answers.filter((_, i) => terms[i]!.id === f.id);
    if (mine.some((r) => r === null)) return null;
    return {
      id: f.id,
      label: f.label,
      hits: Math.max(0, ...mine.map((r) => r!.total_count)),
    };
  };
  const vulnerable = VULNERABLE_FAMILIES.map(signal);
  const pqc = PQC_FAMILIES.map(signal);

  const purls = (sbom?.sbom.packages ?? [])
    .flatMap((p) => p.externalRefs ?? [])
    .filter((ref) => ref.referenceType === "purl")
    .map((ref) => ref.referenceLocator);
  const crypto = new Map<string, CryptoDep>();
  for (const purl of purls) {
    const dep = classifyDependency(purl);
    if (dep && !crypto.has(`${dep.ecosystem}:${dep.name}`))
      crypto.set(`${dep.ecosystem}:${dep.name}`, dep);
  }

  // Known vulnerabilities for pinned dependency versions, from the OSV database.
  let vulnerablePackages: ScanResult["vulnerablePackages"] = null;
  const pinned = [...new Set(purls)].filter((p) => /@[0-9][0-9A-Za-z.+-]*$/.test(p)).slice(0, 500);
  if (pinned.length > 0 && !budget.aborted) {
    try {
      const res = await fetch("https://api.osv.dev/v1/querybatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ queries: pinned.map((purl) => ({ package: { purl } })) }),
        signal: budget,
      });
      if (res.ok) {
        const body = (await res.json()) as { results: { vulns?: { id: string }[] }[] };
        // Counts only: which package and which advisory stay out of public results.
        const hit = body.results.filter((r) => (r.vulns?.length ?? 0) > 0);
        vulnerablePackages = {
          checked: pinned.length,
          affected: hit.length,
          malicious: hit.filter((r) => r.vulns?.some((v) => v.id.startsWith("MAL-"))).length,
        };
      } else {
        console.error(`OSV request failed [${res.status}]`);
      }
    } catch (error) {
      console.error("OSV request failed", error);
    }
  }

  const found = (list: (CodeSignal | null)[]) => list.filter((s): s is CodeSignal => s !== null);
  const result: ScanResult = {
    families: found(vulnerable),
    pqc: found(pqc),
    codeSearched: vulnerable.every((s) => s !== null) && pqc.every((s) => s !== null),
    deps: {
      total: purls.length,
      available: sbom !== null,
      crypto: [...crypto.values()].slice(0, 40),
    },
    vulnerablePackages,
    advisories: advisories
      ? advisories
          .filter((a) => a.state === "published")
          .map((a) => ({ severity: a.severity ?? "unknown" }))
      : null,
    securityPolicy: repo.details?.securityPolicy ?? false,
    lastPushDays: repo.pushed_at
      ? Math.floor((Date.now() - new Date(repo.pushed_at).getTime()) / 86_400_000)
      : null,
    archived: repo.archived,
  };
  const score = pqScore(result);
  const scannedAt = new Date().toISOString();
  // Keep a complete earlier report rather than replacing it with a partial search, or with one
  // whose dependency list or advisories were cut off by the budget.
  const timedOut = budget.aborted;
  if ((!result.codeSearched || timedOut) && existing?.result.codeSearched) {
    return { status: "kept", ...existing, failedSearches, ...(timedOut ? { timedOut } : {}) };
  }
  const { error } = await supabaseAdmin.from("pq_scans").upsert({
    repo_id: repo.id,
    full_name: full,
    score,
    result: result as unknown as NonNullable<Json>,
    scanned_at: scannedAt,
  });
  if (error) console.error("Saving scan failed", error.message);
  // Malware flags stay public: a dependency on a listed malicious package flags the repo straight away.
  if ((vulnerablePackages?.malicious ?? 0) > 0)
    await saveFlags(
      repo.id,
      repo.flag_reasons,
      flagsFor(repo, repo.details, vulnerablePackages?.malicious ?? 0),
      { fullName: repo.full_name, source: "Dependency scan (OSV malicious-packages list)" },
    );
  return { status: "done", score, result, scannedAt, fullName: full };
}

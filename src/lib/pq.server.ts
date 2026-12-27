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
  | { status: "busy" | "not_found" | "limited" };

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
  const searchTerm = (term: string) =>
    gh<CodeSearch>(`/search/code?q=${encodeURIComponent(`${term} repo:${full}`)}&per_page=1`);
  // A family's hit count is its best single term, so a file matching two terms is not counted twice.
  // Code search allows 10 requests a minute for the whole app, so terms and families run one after another.
  const search = async (f: {
    id: string;
    label: string;
    terms: readonly string[];
  }): Promise<CodeSignal | null> => {
    const results: (CodeSearch | null)[] = [];
    for (const term of f.terms) results.push(await searchTerm(term));
    if (results.some((r) => r === null)) return null;
    const ok = results.filter((r): r is CodeSearch => r !== null);
    return {
      id: f.id,
      label: f.label,
      hits: Math.max(0, ...ok.map((r) => r.total_count)),
    };
  };

  const [sbom, advisories] = await Promise.all([
    gh<Sbom>(`/repos/${full}/dependency-graph/sbom`),
    gh<Advisory[]>(`/repos/${full}/security-advisories?per_page=20`),
  ]);
  const vulnerable: (CodeSignal | null)[] = [];
  for (const f of VULNERABLE_FAMILIES) vulnerable.push(await search(f));
  const pqc: (CodeSignal | null)[] = [];
  for (const f of PQC_FAMILIES) pqc.push(await search(f));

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
  if (pinned.length > 0) {
    try {
      const res = await fetch("https://api.osv.dev/v1/querybatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ queries: pinned.map((purl) => ({ package: { purl } })) }),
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
  // Keep a complete earlier report rather than replacing it with a partial search.
  if (!result.codeSearched && existing?.result.codeSearched) {
    return { status: "cached", ...existing };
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

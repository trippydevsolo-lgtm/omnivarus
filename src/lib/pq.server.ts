// Server-only: runs a post-quantum readiness scan of one repository and stores the result.
import type { Json } from "@/integrations/supabase/types";
import { classifyDependency, PQC_FAMILIES, pqScore, VULNERABLE_FAMILIES, type CodeSignal, type CryptoDep, type ScanResult } from "./pq";
import { gh, loadRepo, publicDb } from "./radar.server";

const SCAN_GAP_SECONDS = 65; // nine code searches per scan against GitHub's 10-per-minute limit
const RESCAN_AFTER_MS = 86_400_000;

type Sbom = { sbom: { packages: { externalRefs?: { referenceType: string; referenceLocator: string }[] }[] } };
type CodeSearch = { total_count: number; items: { path: string }[] };
type Advisory = { ghsa_id: string; severity: string | null; summary: string; state: string };

export type ScanOutcome =
  | { status: "done" | "cached"; score: number | null; result: ScanResult; scannedAt: string; fullName: string }
  | { status: "busy" | "not_found" };

export async function readScan(owner: string, name: string) {
  const full = `${owner}/${name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await publicDb()
    .from("pq_scans")
    .select("full_name, score, result, scanned_at")
    .ilike("full_name", full)
    .maybeSingle();
  if (!data) return null;
  return { fullName: data.full_name, score: data.score, result: data.result as unknown as ScanResult, scannedAt: data.scanned_at };
}

export async function runScan(owner: string, name: string): Promise<ScanOutcome> {
  const repo = await loadRepo(owner, name);
  if (!repo) return { status: "not_found" };
  const existing = await readScan(repo.owner, repo.name);
  if (existing && Date.now() - new Date(existing.scannedAt).getTime() < RESCAN_AFTER_MS) {
    return { status: "cached", ...existing };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claimed } = await supabaseAdmin.rpc("claim_scan", { min_gap_seconds: SCAN_GAP_SECONDS });
  if (!claimed) return { status: "busy" };

  const full = repo.full_name;
  const searchTerm = (term: string) =>
    gh<CodeSearch>(`/search/code?q=${encodeURIComponent(`${term} repo:${full}`)}&per_page=5`);
  // A family's hit count is its best single term, so a file matching two terms is not counted twice.
  const search = async (f: { id: string; label: string; terms: readonly string[] }): Promise<CodeSignal | null> => {
    const results = await Promise.all(f.terms.map(searchTerm));
    if (results.some((r) => r === null)) return null;
    const ok = results.filter((r): r is CodeSearch => r !== null);
    return {
      id: f.id,
      label: f.label,
      hits: Math.max(0, ...ok.map((r) => r.total_count)),
      files: [...new Set(ok.flatMap((r) => r.items.map((i) => i.path)))].slice(0, 5),
    };
  };

  // Two rounds, so no more than seven requests are in flight at once.
  const [sbom, advisories, ...vulnerable] = await Promise.all([
    gh<Sbom>(`/repos/${full}/dependency-graph/sbom`),
    gh<Advisory[]>(`/repos/${full}/security-advisories?per_page=20`),
    ...VULNERABLE_FAMILIES.map(search),
  ]);
  const pqc = await Promise.all(PQC_FAMILIES.map(search));

  const purls = (sbom?.sbom.packages ?? [])
    .flatMap((p) => p.externalRefs ?? [])
    .filter((ref) => ref.referenceType === "purl")
    .map((ref) => ref.referenceLocator);
  const crypto = new Map<string, CryptoDep>();
  for (const purl of purls) {
    const dep = classifyDependency(purl);
    if (dep && !crypto.has(`${dep.ecosystem}:${dep.name}`)) crypto.set(`${dep.ecosystem}:${dep.name}`, dep);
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
        const affected = body.results.flatMap((r, i) => {
          const purl = pinned[i];
          if (!purl || !r.vulns?.length) return [];
          const at = purl.lastIndexOf("@");
          return [{ name: decodeURIComponent(purl.slice(4, at)), version: purl.slice(at + 1), ids: r.vulns.slice(0, 4).map((v) => v.id) }];
        });
        vulnerablePackages = { checked: pinned.length, affected: affected.slice(0, 25) };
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
    deps: { total: purls.length, available: sbom !== null, crypto: [...crypto.values()].slice(0, 40) },
    vulnerablePackages,
    advisories: advisories
      ? advisories
          .filter((a) => a.state === "published")
          .map((a) => ({ id: a.ghsa_id, severity: a.severity ?? "unknown", summary: a.summary.slice(0, 160) }))
      : null,
    securityPolicy: repo.details?.securityPolicy ?? false,
    lastPushDays: repo.pushed_at ? Math.floor((Date.now() - new Date(repo.pushed_at).getTime()) / 86_400_000) : null,
    archived: repo.archived,
  };
  const score = pqScore(result);
  const scannedAt = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from("pq_scans")
    .upsert({ repo_id: repo.id, full_name: full, score, result: result as unknown as NonNullable<Json>, scanned_at: scannedAt });
  if (error) console.error("Saving scan failed", error.message);
  return { status: "done", score, result, scannedAt, fullName: full };
}

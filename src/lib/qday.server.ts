// Server-only: the gradual Q-Day scan queue and the leaderboard read.
import { storedScore } from "./pq";
import { runScan } from "./pq.server";
import { curveWatch, pqcEvidence } from "./evidence";
import { QDAY_LIBRARIES, nextToScan, rankBoard } from "./qday";
import { publicDb } from "./radar.server";
import { reportError } from "./sentry";

const TICK_URL = "https://omnivarus.dev/api/public/jobs/tick";
/** The scheduler hangs up after 5 s; a scan slower than this is reported, since it is close to being cut off. */
export const QDAY_SLOW_MS = 4_000;
/**
 * A scheduled scan's budget. The host stops background work about 10 seconds after the tick
 * replies, so the 15-second budget of a scan someone starts was longer than the run itself: from
 * 29 Dec 18:30 every scheduled scan was cut off before it could stop cleanly and save its report.
 */
export const QDAY_SCAN_BUDGET_MS = 6_000;

/** What a scheduled scan outcome should say in Sentry, or null when it went as expected. */
export function qdayProblem(
  repo: string,
  outcome: { status: string; failedSearches?: number; timedOut?: boolean },
  tookMs: number,
): string | null {
  if (outcome.status === "not_found") return `Q-Day scan: ${repo} not found on GitHub`;
  if (outcome.status === "kept" && outcome.timedOut)
    return `Q-Day scan: ${repo} kept its earlier report, the scan ran out of time (${outcome.failedSearches ?? 0} of 9 code searches failed)`;
  if (outcome.status === "kept")
    return `Q-Day scan: ${repo} kept its earlier report, ${outcome.failedSearches ?? "some"} of 9 code searches failed`;
  if (outcome.status === "cached")
    return `Q-Day scan: ${repo} was due on the list but its stored report is still fresh`;
  if (tookMs > QDAY_SLOW_MS) return `Q-Day scan: ${repo} took ${Math.round(tookMs / 1000)} s`;
  return null;
}

/** Scans one library from the list per call. `runScan` holds the shared scan gap, so GitHub's code-search limit is respected. */
export async function runQday() {
  const { data } = await publicDb().from("pq_scans").select("full_name, scanned_at").limit(2000);
  const scannedAt = new Map(
    (data ?? []).map((s) => [s.full_name.toLowerCase(), new Date(s.scanned_at).getTime()]),
  );
  const now = Date.now();
  const repo = nextToScan(scannedAt, now, Math.floor(now / 600_000));
  if (!repo) return { repo: null, status: "all fresh" };
  const [owner = "", name = ""] = repo.split("/");
  const startedMs = Date.now();
  // Logged before the scan, so a run that is still cut off names the repo it was on.
  console.log(`[qday] scanning ${repo}`);
  const outcome = await runScan(owner, name, undefined, QDAY_SCAN_BUDGET_MS);
  const tookMs = Date.now() - startedMs;
  console.log(`[qday] ${repo} ${outcome.status} in ${tookMs}ms`);
  const problem = qdayProblem(repo, outcome, tookMs);
  if (problem) {
    console.error(problem);
    reportError(new Error(problem), { runtime: "server", url: TICK_URL, where: "job:qday" });
  }
  return { repo, status: outcome.status, tookMs };
}

type PqcSignal = { id: string; hits: number };
type StoredItem = { id: string; hits: number; kind: string; name: string };
const asList = (v: unknown): StoredItem[] => (Array.isArray(v) ? (v as StoredItem[]) : []);

export async function loadBoard() {
  const { data, error } = await publicDb()
    .from("pq_scans")
    .select(
      "full_name, score, scanned_at, pqc:result->pqc, families:result->families, crypto:result->deps->crypto, codeSearched:result->codeSearched",
    )
    .limit(2000);
  if (error) console.error("Leaderboard read failed", error.message);
  const scans = new Map((data ?? []).map((s) => [s.full_name.toLowerCase(), s]));
  const has = (pqc: unknown, id: string) =>
    Array.isArray(pqc) && (pqc as PqcSignal[]).some((p) => p.id === id && p.hits > 0);
  return rankBoard(
    QDAY_LIBRARIES.map((l) => {
      const s = scans.get(l.repo.toLowerCase());
      return {
        ...l,
        score: s
          ? storedScore(
              {
                families: s.families,
                pqc: s.pqc,
                deps: { crypto: s.crypto ?? [] },
                codeSearched: s.codeSearched,
              },
              s.score,
            )
          : null,
        scannedAt: s?.scanned_at ?? null,
        codeSearched: s ? s.codeSearched !== false : null,
        mlkem: has(s?.pqc, "mlkem"),
        mldsa: has(s?.pqc, "mldsa"),
        evidence: s
          ? pqcEvidence({ repo: l.repo, pqc: asList(s.pqc), crypto: asList(s.crypto) }).level
          : null,
        curve: s ? curveWatch({ families: asList(s.families), crypto: asList(s.crypto) }) : null,
      };
    }),
  );
}

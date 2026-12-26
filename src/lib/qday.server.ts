// Server-only: the gradual Q-Day scan queue and the leaderboard read.
import { storedScore } from "./pq";
import { runScan } from "./pq.server";
import { curveWatch, pqcEvidence } from "./evidence";
import { QDAY_LIBRARIES, nextToScan, rankBoard } from "./qday";
import { publicDb } from "./radar.server";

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
  const outcome = await runScan(owner, name);
  if (outcome.status === "not_found") console.error(`Q-Day scan: ${repo} not found on GitHub`);
  return { repo, status: outcome.status };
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

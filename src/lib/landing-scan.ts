// The landing's "Test the cryptography" tile: the newest stored post-quantum scan of a repo that the
// radar would also show (not flagged, not adult, featured). One small read. Display only: never an
// input to any score, label or Call.
export type LandingScanFamily = { id: string; label: string; hits: number };

export type LandingScan = {
  fullName: string;
  score: number | null;
  scannedAt: string;
  codeSearched: boolean;
  /** Quantum-vulnerable families with at least one file, most files first. */
  families: LandingScanFamily[];
  /** Post-quantum algorithms with at least one file. */
  pqc: LandingScanFamily[];
};

type ScanRow = {
  repo_id: number;
  full_name: string;
  score: number | null;
  scanned_at: string;
  families: LandingScanFamily[] | null;
  pqc: LandingScanFamily[] | null;
  codeSearched: boolean | null;
};

/** Picks the newest allowed scan that found public-key crypto, so the tile has something to show. */
export function pickLandingScan(rows: ScanRow[], allowed: Set<number>): LandingScan | null {
  for (const r of rows) {
    if (!allowed.has(r.repo_id)) continue;
    const families = (r.families ?? []).filter((f) => f.hits > 0).sort((a, b) => b.hits - a.hits);
    const pqc = (r.pqc ?? []).filter((f) => f.hits > 0);
    if (families.length === 0 && pqc.length === 0) continue;
    return {
      fullName: r.full_name,
      score: r.score,
      scannedAt: r.scanned_at,
      codeSearched: r.codeSearched !== false,
      families: families.slice(0, 3),
      pqc: pqc.slice(0, 2),
    };
  }
  return null;
}

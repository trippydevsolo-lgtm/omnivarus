// Builder portfolio rules over the tracked repos already read for a builder profile.
// Gains come from each repo's stored, measured 7-day growth; unmeasured repos are left out, never guessed.
import { starsGained } from "./signals";

export type PortfolioInput = {
  full_name: string;
  sector: string;
  stars: number;
  v7d: number | null;
  v7d_measured: boolean | null;
};

/** Fewer measured repos than this and the profile shows no concentration figure. */
export const CONCENTRATION_MIN_MEASURED = 3;
/** One repo with at least this share of the builder's 7-day gain is "one repo". */
export const ONE_REPO_SHARE = 0.5;

export type ConcentrationVerdict = "one" | "spread" | "quiet" | "insufficient";

export type Concentration = {
  tracked: number;
  measured: number;
  /** Stars gained over 7 days across measured repos; losses don't cancel gains. */
  gained: number;
  top: { full_name: string; gained: number } | null;
  /** Share of `gained` from the top repo, 0 to 1, or null with no gain. */
  topShare: number | null;
  verdict: ConcentrationVerdict;
};

const measuredGains = (rows: PortfolioInput[]) =>
  rows
    .filter((r) => r.v7d_measured && r.v7d !== null)
    .map((r) => ({ ...r, gained: starsGained(r.stars, Number(r.v7d)) }));

export function builderConcentration(rows: PortfolioInput[]): Concentration {
  const gains = measuredGains(rows).sort(
    (a, b) => b.gained - a.gained || a.full_name.localeCompare(b.full_name),
  );
  const gained = gains.reduce((s, g) => s + g.gained, 0);
  const first = gains[0];
  const top =
    first && first.gained > 0 ? { full_name: first.full_name, gained: first.gained } : null;
  const topShare = top && gained > 0 ? top.gained / gained : null;
  let verdict: ConcentrationVerdict;
  if (gains.length < CONCENTRATION_MIN_MEASURED) verdict = "insufficient";
  else if (gained === 0) verdict = "quiet";
  else if ((topShare ?? 0) >= ONE_REPO_SHARE) verdict = "one";
  else verdict = "spread";
  return { tracked: rows.length, measured: gains.length, gained, top, topShare, verdict };
}

export type FootprintRow = {
  sector: string;
  repos: number;
  stars: number;
  /** Measured repos in this sector, and the stars they gained in 7 days. */
  measured: number;
  gained: number;
};

/** Where a builder's tracked repos sit: most repos first, then most stars. */
export function sectorFootprint(rows: PortfolioInput[]): FootprintRow[] {
  const by = new Map<string, FootprintRow>();
  for (const r of rows) {
    const row = by.get(r.sector) ?? {
      sector: r.sector,
      repos: 0,
      stars: 0,
      measured: 0,
      gained: 0,
    };
    row.repos += 1;
    row.stars += r.stars;
    if (r.v7d_measured && r.v7d !== null) {
      row.measured += 1;
      row.gained += starsGained(r.stars, Number(r.v7d));
    }
    by.set(r.sector, row);
  }
  return [...by.values()].sort(
    (a, b) => b.repos - a.repos || b.stars - a.stars || a.sector.localeCompare(b.sector),
  );
}

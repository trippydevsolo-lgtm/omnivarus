// Is a sector's growth broad, or one hit? Pure rules over rows already read for the sector page.
// Gains come from each repo's stored, measured 7-day growth; unmeasured repos are left out, never guessed.
import { starsGained } from "./signals";

export type BreadthInput = {
  full_name: string;
  stars: number;
  v7d: number | null;
  v7d_measured: boolean | null;
};

/** Fewer measured repos than this and the page shows the counts but no verdict. */
export const BREADTH_MIN_MEASURED = 10;
/** Nor when under this share of the sector's tracked repos has a measured reading. */
export const BREADTH_MIN_COVERAGE = 0.25;
/** One repo with at least this share of the sector's 7-day gain is "one hit". */
export const ONE_HIT_SHARE = 0.5;
/** The top three with at least this share is "led by a few". */
export const FEW_SHARE = 0.6;

export type BreadthVerdict = "broad" | "few" | "one" | "quiet" | "insufficient";

export type Breadth = {
  tracked: number;
  measured: number;
  grew: number;
  /** Stars gained over 7 days across measured repos; losses don't cancel gains. */
  gained: number;
  /** Share of `gained` from the top one and top three repos, 0 to 1, or null with no gain. */
  topShare: number | null;
  top3Share: number | null;
  /** Fewest repos that together brought at least half the gain. */
  halfBy: number | null;
  top: { full_name: string; gained: number }[];
  verdict: BreadthVerdict;
};

export function sectorBreadth(rows: BreadthInput[]): Breadth {
  const measured = rows.filter((r) => r.v7d_measured && r.v7d !== null);
  const gains = measured
    .map((r) => ({ full_name: r.full_name, gained: starsGained(r.stars, Number(r.v7d)) }))
    .sort((a, b) => b.gained - a.gained || a.full_name.localeCompare(b.full_name));
  const gained = gains.reduce((s, g) => s + g.gained, 0);
  const grew = measured.filter((r) => Number(r.v7d) > 0).length;
  const share = (n: number) =>
    gained > 0 ? gains.slice(0, n).reduce((s, g) => s + g.gained, 0) / gained : null;
  let halfBy: number | null = null;
  if (gained > 0) {
    let run = 0;
    for (let i = 0; i < gains.length; i++) {
      run += gains[i]?.gained ?? 0;
      if (run * 2 >= gained) {
        halfBy = i + 1;
        break;
      }
    }
  }
  const topShare = share(1);
  const top3Share = share(3);
  let verdict: BreadthVerdict;
  if (
    measured.length < BREADTH_MIN_MEASURED ||
    measured.length < rows.length * BREADTH_MIN_COVERAGE
  )
    verdict = "insufficient";
  else if (gained === 0) verdict = "quiet";
  else if ((topShare ?? 0) >= ONE_HIT_SHARE) verdict = "one";
  else if ((top3Share ?? 0) >= FEW_SHARE) verdict = "few";
  else verdict = "broad";
  return {
    tracked: rows.length,
    measured: measured.length,
    grew,
    gained,
    topShare,
    top3Share,
    halfBy,
    top: gains.filter((g) => g.gained > 0).slice(0, 3),
    verdict,
  };
}

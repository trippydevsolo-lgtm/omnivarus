// Are newcomers winning? Pure rules over rows already read for the sector page.
// A newcomer is a repo created on GitHub in the last NEWCOMER_DAYS days. Gains come from each repo's
// stored, measured 7-day growth, as in growth spread; unmeasured repos are left out, never guessed.
import { BREADTH_MIN_COVERAGE, BREADTH_MIN_MEASURED } from "./sector-breadth";
import { starsGained } from "./signals";

export type NewcomerInput = {
  full_name: string;
  stars: number;
  v7d: number | null;
  v7d_measured: boolean | null;
  repo_created_at: string | null;
};

/** A repo created on GitHub within this many days of the reading is a newcomer. */
export const NEWCOMER_DAYS = 90;
/** Fewer measured newcomers than this and the page shows the counts but no verdict. */
export const NEWCOMERS_MIN = 3;
/** Newcomers with at least this share of the week's stars are "winning". */
export const WINNING_SHARE = 0.5;
/** Newcomers' share of stars this many times their share of repos (or more) reads "punching above". */
export const ABOVE_RATIO = 1.5;

export type NewcomerVerdict =
  "winning" | "above" | "inLine" | "behind" | "none" | "fewNew" | "quiet" | "insufficient";

export type Newcomers = {
  /** Tracked repos, and how many of them are newcomers. */
  tracked: number;
  newTracked: number;
  measured: number;
  newMeasured: number;
  /** Stars gained over 7 days across measured repos, and the newcomers' part of it. */
  gained: number;
  newGained: number;
  /** Newcomers' share of the measured repos and of the gain, 0 to 1, or null when there's nothing to share. */
  repoShare: number | null;
  gainShare: number | null;
  /** Share of the newcomers' gain from the single biggest newcomer, 0 to 1, or null. */
  topNewShare: number | null;
  /** Newcomers that gained the most, at most three, with their age in days. */
  top: { full_name: string; gained: number; days: number }[];
  verdict: NewcomerVerdict;
};

const DAY = 86_400_000;

export function sectorNewcomers(rows: NewcomerInput[], now: number): Newcomers {
  const age = (r: NewcomerInput) => {
    const t = r.repo_created_at ? Date.parse(r.repo_created_at) : NaN;
    return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / DAY)) : null;
  };
  const isNew = (r: NewcomerInput) => {
    const a = age(r);
    return a !== null && a < NEWCOMER_DAYS;
  };
  const measured = rows.filter((r) => r.v7d_measured && r.v7d !== null);
  const gainOf = (r: NewcomerInput) => starsGained(r.stars, Number(r.v7d));
  const gained = measured.reduce((s, r) => s + gainOf(r), 0);
  const fresh = measured
    .filter(isNew)
    .map((r) => ({ full_name: r.full_name, gained: gainOf(r), days: age(r) ?? 0 }))
    .sort((a, b) => b.gained - a.gained || a.full_name.localeCompare(b.full_name));
  const newGained = fresh.reduce((s, f) => s + f.gained, 0);
  const repoShare = measured.length > 0 ? fresh.length / measured.length : null;
  const gainShare = gained > 0 ? newGained / gained : null;
  const topNewShare = newGained > 0 ? (fresh[0]?.gained ?? 0) / newGained : null;

  let verdict: NewcomerVerdict;
  if (
    measured.length < BREADTH_MIN_MEASURED ||
    measured.length < rows.length * BREADTH_MIN_COVERAGE
  )
    verdict = "insufficient";
  else if (gained === 0) verdict = "quiet";
  else if (fresh.length === 0) verdict = "none";
  else if (fresh.length < NEWCOMERS_MIN) verdict = "fewNew";
  else if ((gainShare ?? 0) >= WINNING_SHARE) verdict = "winning";
  else if ((gainShare ?? 0) >= (repoShare ?? 0) * ABOVE_RATIO) verdict = "above";
  else if ((gainShare ?? 0) * ABOVE_RATIO >= (repoShare ?? 0)) verdict = "inLine";
  else verdict = "behind";

  return {
    tracked: rows.length,
    newTracked: rows.filter(isNew).length,
    measured: measured.length,
    newMeasured: fresh.length,
    gained,
    newGained,
    repoShare,
    gainShare,
    topNewShare,
    top: fresh.filter((f) => f.gained > 0).slice(0, 3),
    verdict,
  };
}

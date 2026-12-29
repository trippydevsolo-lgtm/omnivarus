// Is a sector alive or stale? Pure rules over rows already read for the sector page.
// Work comes from the default-branch commits counted, by author date, in the 7 days before each
// repo's dossier details were last read; a repo with no count is left out, never guessed.
import { starsGained } from "./signals";

export type ActivityInput = {
  full_name: string;
  stars: number;
  v7d: number | null;
  v7d_measured: boolean | null;
  pushed_at: string | null;
  archived: boolean | null;
  /** details->commits->>in7d, as PostgREST returns it: text, or null when never read. */
  commits7d: string | number | null;
};

/** Fewer repos with a commit count than this and the page shows the counts but no verdict. */
export const ACTIVITY_MIN_KNOWN = 10;
/** At least this share with commits this week reads "mostly being worked on". */
export const ACTIVE_SHARE = 0.7;
/** Under this share reads "mostly quiet". */
export const QUIET_SHARE = 0.4;
/** Ten or more commits in the week counts as busy. */
export const BUSY_COMMITS = 10;
/** No push to any branch for this long counts as stale. */
export const STALE_DAYS = 30;

export type ActivityBand = "busy" | "some" | "quiet" | "stale" | "archived";
export type ActivityVerdict = "active" | "mixed" | "quiet" | "insufficient";

export type Activity = {
  tracked: number;
  /** Repos with a commit count (or archived, which needs none). */
  known: number;
  bands: Record<ActivityBand, number>;
  /** Share of `known` with at least one commit in the week, 0 to 1, or null with none known. */
  activeShare: number | null;
  /** Stars gained over 7 days (measured repos only) and the part that went to repos with no commits. */
  gained: number;
  gainedQuiet: number;
  /** The quiet or stale repos that gained the most stars, so the reader can look. */
  quietRisers: { full_name: string; gained: number }[];
  verdict: ActivityVerdict;
};

const DAY = 86_400_000;

export function bandOf(r: ActivityInput, now: number): ActivityBand | null {
  if (r.archived) return "archived";
  if (r.commits7d === null || r.commits7d === "") return null;
  const c = Number(r.commits7d);
  if (!Number.isFinite(c)) return null;
  if (c >= BUSY_COMMITS) return "busy";
  if (c > 0) return "some";
  const pushed = r.pushed_at ? new Date(r.pushed_at).getTime() : NaN;
  if (Number.isFinite(pushed) && now - pushed <= STALE_DAYS * DAY) return "quiet";
  return "stale";
}

export function sectorActivity(rows: ActivityInput[], now: number = Date.now()): Activity {
  const bands: Record<ActivityBand, number> = { busy: 0, some: 0, quiet: 0, stale: 0, archived: 0 };
  let gained = 0;
  let gainedQuiet = 0;
  const risers: { full_name: string; gained: number }[] = [];
  for (const r of rows) {
    const band = bandOf(r, now);
    if (band) bands[band] += 1;
    const g = r.v7d_measured && r.v7d !== null ? starsGained(r.stars, Number(r.v7d)) : 0;
    gained += g;
    if (band === "quiet" || band === "stale" || band === "archived") {
      gainedQuiet += g;
      if (g > 0) risers.push({ full_name: r.full_name, gained: g });
    }
  }
  const known = bands.busy + bands.some + bands.quiet + bands.stale + bands.archived;
  const activeShare = known > 0 ? (bands.busy + bands.some) / known : null;
  let verdict: ActivityVerdict;
  if (known < ACTIVITY_MIN_KNOWN || activeShare === null) verdict = "insufficient";
  else if (activeShare >= ACTIVE_SHARE) verdict = "active";
  else if (activeShare < QUIET_SHARE) verdict = "quiet";
  else verdict = "mixed";
  risers.sort((a, b) => b.gained - a.gained || a.full_name.localeCompare(b.full_name));
  return {
    tracked: rows.length,
    known,
    bands,
    activeShare,
    gained,
    gainedQuiet,
    quietRisers: risers.slice(0, 3),
    verdict,
  };
}

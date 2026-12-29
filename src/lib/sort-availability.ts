/**
 * Which sort options can change the order right now. A sort with nothing to sort on stays in the
 * menu but is disabled with the reason, and turns on by itself once the data is there.
 */
import type { ResultRow, ResultSort } from "./call-results";

/** Screener sorts by visitor totals (watches and 7-day votes). Display order only, never a score. */
export const VOTE_SORTS = ["watched", "sig_boost", "sig_prod", "sig_docs"] as const;
export type VoteSort = (typeof VOTE_SORTS)[number];

export const isVoteSort = (s: string): s is VoteSort =>
  (VOTE_SORTS as readonly string[]).includes(s);

/** The highest watch or vote total of any repo, per sort. null = couldn't check: leave every sort on. */
export type VoteActivity = Record<VoteSort, number> | null;

/** A vote sort needs at least one repo with a vote; with none, every row ties and momentum decides. */
export const voteSortReady = (activity: VoteActivity, sort: VoteSort) =>
  activity === null || activity[sort] > 0;

/**
 * Vote sorts only run highest first: lowest first puts thousands of repos with no votes on top,
 * which is the momentum order again.
 */
export const effectiveAsc = (sort: string, asc: boolean) => (isVoteSort(sort) ? false : asc);

/** Results sorts need two graded Calls with the number they sort on, else every order is the same. */
export const MIN_SORTABLE = 2;

export function resultSortReady(rows: ResultRow[], sort: ResultSort): boolean {
  const has = (f: (r: ResultRow) => number | null) => rows.filter((r) => f(r) !== null).length;
  const n =
    sort === "pct7"
      ? has((r) => r.pct7)
      : sort === "pct30"
        ? has((r) => r.pct30)
        : sort === "now"
          ? has((r) => r.pctNow)
          : rows.length;
  return n >= MIN_SORTABLE;
}

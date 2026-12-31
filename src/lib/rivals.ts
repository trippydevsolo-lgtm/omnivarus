// Who a dossier's Rivals tab sets a repo against. Pure ranking over rows already read: the repo's
// sector pool plus tracked repos that share its topics. Nothing here changes a score, a label,
// a flag or a Call; it only picks which repos are shown side by side.

/** Topics that say nothing about what a repo does, so sharing one never makes two repos rivals. */
const EMPTY_TOPICS = new Set([
  "awesome",
  "awesome-list",
  "free",
  "github",
  "open-source",
  "opensource",
  "good-first-issue",
  "first-timers",
  "beginner-friendly",
  "help-wanted",
  "mit",
  "mit-license",
]);

const meaningful = (t: string) => !EMPTY_TOPICS.has(t) && !t.startsWith("hacktoberfest");

/** A repo from another sector needs at least this many shared topics to count as a rival... */
export const CROSS_SECTOR_MIN = 2;
/** ...and at least this close an overlap, so a repo that lists twenty topics can't match on two. */
export const CROSS_SECTOR_CLOSENESS = 0.5;

/**
 * How close two repos' topics are: shared topics over the square root of how many the other repo
 * lists. Sharing 3 of 5 beats sharing 3 of 20, so topic-stuffed repos don't crowd out real rivals.
 */
export const closeness = (shared: number, theirs: number) =>
  shared ? shared / Math.sqrt(Math.max(theirs, 1)) : 0;

export type RivalCandidate = {
  id: number;
  sector: string | null;
  topics: string[] | null;
  stars_per_day: number;
};

export type Ranked<T> = T & { shared_topics: string[] };

/**
 * Up to `limit` rivals, closest first: closest topic overlap, then same sector, then most stars
 * per day. A repo in the same sector always qualifies; one from another sector only with two or
 * more shared topics and a close overlap, so one common topic never pulls in an unrelated repo.
 */
export function pickRivals<T extends RivalCandidate>(
  repo: Pick<RivalCandidate, "id" | "sector" | "topics">,
  pool: readonly T[],
  limit = 5,
): Ranked<T>[] {
  const mine = new Set((repo.topics ?? []).map((t) => t.toLowerCase()).filter(meaningful));
  const seen = new Set<number>([repo.id]);
  const out: { r: Ranked<T>; same: boolean; close: number }[] = [];
  for (const r of pool) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const theirs = [...new Set((r.topics ?? []).map((t) => t.toLowerCase()))].filter(meaningful);
    const shared = theirs.filter((t) => mine.has(t));
    const close = closeness(shared.length, theirs.length);
    const same = !!repo.sector && r.sector === repo.sector;
    if (!same && (shared.length < CROSS_SECTOR_MIN || close < CROSS_SECTOR_CLOSENESS)) continue;
    out.push({ r: { ...r, shared_topics: shared.sort() }, same, close });
  }
  out.sort(
    (a, b) =>
      b.close - a.close || Number(b.same) - Number(a.same) || b.r.stars_per_day - a.r.stars_per_day,
  );
  return out.slice(0, limit).map((x) => x.r);
}

/** The repo's own topics worth matching on, for the topic query. */
export const matchTopics = (topics: readonly string[] | null | undefined) =>
  [...new Set((topics ?? []).map((t) => t.toLowerCase()).filter(meaningful))].slice(0, 20);

// Builder profile: GitHub follower counts Omnivarus saved on different days. A count is saved when
// Omnivarus reads commits on one of the builder's repos, so readings are uneven: some days have
// none. Shown only with FOLLOWERS_MIN_READINGS readings spanning FOLLOWERS_MIN_SPAN_DAYS. Pure.

export type FollowerReading = { day: string; followers: number };

export const FOLLOWERS_MIN_READINGS = 3;
export const FOLLOWERS_MIN_SPAN_DAYS = 7;

export type BuilderFollowers = {
  first: FollowerReading;
  latest: FollowerReading;
  change: number;
  /** Change as a share of the first reading; null when the first reading is 0. */
  share: number | null;
  spanDays: number;
  /** Oldest first, each with its change from the reading before (null for the first). */
  readings: (FollowerReading & { delta: number | null })[];
};

const DAY = 86_400_000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function builderFollowers(rows: FollowerReading[]): BuilderFollowers | null {
  const byDay = new Map<string, number>();
  for (const r of rows) {
    if (DAY_RE.test(r.day) && Number.isFinite(r.followers) && r.followers >= 0) {
      byDay.set(r.day, r.followers);
    }
  }
  const sorted = [...byDay].sort(([a], [b]) => a.localeCompare(b));
  const head = sorted[0];
  const last = sorted[sorted.length - 1];
  if (sorted.length < FOLLOWERS_MIN_READINGS || !head || !last) return null;
  const first = { day: head[0], followers: head[1] };
  const latest = { day: last[0], followers: last[1] };
  const spanDays = Math.round(
    (Date.parse(`${latest.day}T00:00:00Z`) - Date.parse(`${first.day}T00:00:00Z`)) / DAY,
  );
  if (spanDays < FOLLOWERS_MIN_SPAN_DAYS) return null;
  const change = latest.followers - first.followers;
  return {
    first,
    latest,
    change,
    share: first.followers > 0 ? change / first.followers : null,
    spanDays,
    readings: sorted.map(([day, followers], i) => ({
      day,
      followers,
      delta: i === 0 ? null : followers - (sorted[i - 1]?.[1] ?? followers),
    })),
  };
}

/** A reading older than three hourly runs: the numbers on the page may be out of date. */
export const STALE_READING_MS = 3 * 3_600_000;

export function readingStale(fetchedAt: string, now: number): boolean {
  const t = new Date(fetchedAt).getTime();
  return Number.isFinite(t) && now - t > STALE_READING_MS;
}

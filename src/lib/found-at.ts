/**
 * "Found at X stars": the first star reading Omnivarus has on file for a repo.
 *
 * Star readings are kept for 30 days and then deleted, so the oldest reading on file is only the
 * true first reading while it is younger than that. Past it, the first reading is gone and we
 * show nothing rather than pass off a later reading as the find. Display only: never feeds a score.
 */
import { msg } from "@/i18n/messages";

export const READINGS_KEPT_DAYS = 30;
// One day of margin so a reading about to be deleted is never mistaken for the first.
const TRUST_DAYS = READINGS_KEPT_DAYS - 1;

export type Reading = { taken_at: string; stars: number };
export type FirstReading = { stars: number; at: string };

export function firstReading(
  oldest: Reading | null | undefined,
  now = Date.now(),
): FirstReading | null {
  if (!oldest) return null;
  const t = Date.parse(oldest.taken_at);
  if (!Number.isFinite(t) || now - t > TRUST_DAYS * 86_400_000) return null;
  return { stars: oldest.stars, at: oldest.taken_at };
}

/** How the repo came onto Omnivarus. Repos added by members are recorded from 28 Dec 2026; older
 * ones share one stored value with the sector sweeps. */
export function sourceLabel(foundBy: string | null | undefined): string {
  if (foundBy === "discovery") return msg("Daily discovery sweep");
  if (foundBy === "added") return msg("Added by a signed-in member");
  return msg("Sector sweep or a visitor's search");
}

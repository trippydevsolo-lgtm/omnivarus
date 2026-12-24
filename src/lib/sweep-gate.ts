/**
 * Server-side gate for `sweepRadar`, which any visitor's tab may call. The browser only asks when
 * the data is stale (site-chrome.tsx); the server now checks the same rule itself, so repeated
 * calls from a script cost one small read instead of a round of lease claims. Pure; tested.
 */
/** Past this age the hourly schedule has missed a run (matches STALE_FALLBACK_MS in site-chrome). */
export const SWEEP_STALE_MS = 75 * 60_000;
/** While the first rounds are still seeding, the browser asks every 30 seconds. */
export const SWEEP_SEED_MS = 30_000;

export function sweepIsDue(
  state: { refreshed_at: string | null; step: number } | null,
  seedSteps: number,
  now: number,
): boolean {
  // No readable state: let the leases decide, as before.
  if (!state) return true;
  const maxAge = state.step < seedSteps ? SWEEP_SEED_MS : SWEEP_STALE_MS;
  if (!state.refreshed_at) return true;
  const at = new Date(state.refreshed_at).getTime();
  if (Number.isNaN(at)) return true;
  return now - at > maxAge;
}

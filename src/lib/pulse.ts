// Screener "pulse": the public watch total and 7-day community signal totals for a repo.
// Display only. These numbers are opinions and follows, and must never feed Early Signal,
// Called it or any signal label (src/test/public-counts.test.ts guards the scoring code).

export const SIGNAL_KINDS = [
  ["boost", "Boost"],
  ["prod", "Used in prod"],
  ["side", "Side project"],
  ["docs", "Great docs"],
  ["friction", "Setup friction"],
] as const;

export type SignalKind = (typeof SIGNAL_KINDS)[number][0];

export type PublicCounts = { watchers: number } & Record<SignalKind, number>;

export const EMPTY_COUNTS: PublicCounts = {
  watchers: 0,
  boost: 0,
  prod: 0,
  side: 0,
  docs: 0,
  friction: 0,
};

/** The signals with at least one vote in the last 7 days, most voted first; ties keep the list order. */
export function topSignals(
  counts: PublicCounts,
  max = 2,
): { kind: SignalKind; label: string; votes: number }[] {
  return SIGNAL_KINDS.map(([kind, label], i) => ({ kind, label, votes: counts[kind], i }))
    .filter((s) => s.votes > 0)
    .sort((a, b) => b.votes - a.votes || a.i - b.i)
    .slice(0, Math.max(0, max))
    .map(({ kind, label, votes }) => ({ kind, label, votes }));
}

/** "Watched by 3": signed-in members only, so it is a floor, not the real audience. */
export function watchedLabel(watchers: number): string {
  return `Watched by ${Math.max(0, Math.floor(watchers)).toLocaleString("en-US")}`;
}

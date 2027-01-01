// The worked example on /calls/method: the most recently graded Call, numbered in call order.
import type { CallRow } from "@/components/call-receipt";

/** The most recently graded Call, numbered in call order, for the worked example. */
export function exampleCall(calls: CallRow[]): { c: CallRow; n: number } | null {
  const ordered = [...calls].sort(
    (a, b) => Date.parse(a.called_at) - Date.parse(b.called_at) || a.id - b.id,
  );
  let best: { c: CallRow; n: number; at: number } | null = null;
  ordered.forEach((c, i) => {
    if (!c.checked_7d_at || c.stars_7d === null || c.stars_at_call <= 0) return;
    const at = Date.parse(c.checked_7d_at);
    if (!best || at >= best.at) best = { c, n: i + 1, at };
  });
  return best ? { c: (best as { c: CallRow }).c, n: (best as { n: number }).n } : null;
}

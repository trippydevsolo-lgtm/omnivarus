/**
 * Percentages that stay honest when they are tiny. Two decimals turn a real but small daily
 * growth into "+0.00%", which reads as nothing at all; these keep enough digits to show it,
 * and print "<" once a value is too small to print.
 */
const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");

/** A daily growth rate in percent, such as +0.12%, +0.004% or <+0.001%. */
export function dailyPct(v: number): string {
  const a = Math.abs(v);
  if (a === 0) return "0%";
  if (a < 0.001) return `<${sign(v)}0.001%`;
  return `${sign(v)}${a.toFixed(a < 0.1 ? 3 : 2)}%`;
}

/** A share of a whole in percent: 12%, 0.4% or <0.1%. */
export function sharePct(v: number): string {
  if (v <= 0) return "0%";
  if (v < 0.1) return "<0.1%";
  return v < 1 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`;
}

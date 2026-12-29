import { useNum } from "@/i18n";
import { formatCompact } from "@/lib/signals";

/**
 * A count in a tight spot: the short form (1.5K, always rounded down so it never shows more than
 * the real number), with the exact count on hover and for screen readers. Under 1,000 it is
 * simply the exact count. Evidence (dossiers, Calls, receipts, Results, Compare) shows the exact
 * count with useNum() instead of this.
 */
export function Count({ n }: { n: number }) {
  const num = useNum();
  const exact = num(Math.round(n));
  if (Math.abs(n) < 1000) return <>{exact}</>;
  return (
    <span title={exact}>
      <span aria-hidden="true">{formatCompact(n)}</span>
      <span className="sr-only">{exact}</span>
    </span>
  );
}

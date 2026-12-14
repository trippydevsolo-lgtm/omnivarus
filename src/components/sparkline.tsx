/** Star history drawn from stored snapshots. */
export function Sparkline({ points }: { points: { taken_at: string; stars: number }[] }) {
  if (points.length < 2) {
    return (
      <div className="label-mono flex h-40 items-center justify-center border border-dashed border-border text-muted-foreground">
        Collecting snapshots — history appears after the next sweeps
      </div>
    );
  }
  const xs = points.map((p) => new Date(p.taken_at).getTime());
  const ys = points.map((p) => p.stars);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = 600;
  const h = 160;
  const coords = points.map((_, i) => {
    const x = ((xs[i]! - minX) / Math.max(1, maxX - minX)) * w;
    const y = h - 8 - ((ys[i]! - minY) / Math.max(1, maxY - minY)) * (h - 16);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="h-40 w-full border border-border bg-surface"
      role="img"
      aria-label={`Star history from ${minY} to ${maxY} stars across ${points.length} snapshots`}
    >
      <polygon points={`0,${h} ${coords.join(" ")} ${w},${h}`} className="fill-signal/15" />
      <polyline points={coords.join(" ")} fill="none" className="stroke-signal" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

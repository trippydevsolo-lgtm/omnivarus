import { useState } from "react";

import { StateBox } from "@/components/kit";
import { cn } from "@/lib/utils";

const RANGES = [7, 30, 90] as const;
const W = 600;
const H = 180;

/**
 * Star history on a true time axis. The window always ends at the last reading; the stretch
 * before the first stored snapshot is hatched as unobserved rather than drawn in.
 */
export function StarChart({ points, now }: { points: { taken_at: string; stars: number }[]; now: number }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const start = now - range * 86_400_000;
  const inWindow = points
    .map((p) => ({ t: new Date(p.taken_at).getTime(), stars: p.stars }))
    .filter((p) => p.t >= start && p.t <= now);
  const first = inWindow[0];
  const ys = inWindow.map((p) => p.stars);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const x = (t: number) => ((t - start) / (now - start)) * W;
  const y = (v: number) => H - 10 - ((v - minY) / Math.max(1, maxY - minY)) * (H - 20);
  const coords = inWindow.map((p) => `${x(p.t).toFixed(1)},${y(p.stars).toFixed(1)}`);
  const unobserved = first ? x(first.t) : W;
  const day = (t: number) => new Date(t).toISOString().slice(0, 10);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div role="group" aria-label="Chart range" className="inline-flex border border-border">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cn("label-mono px-3 py-1.5", range === r ? "bg-signal text-primary-foreground" : "text-foreground/80 hover:text-signal")}
            >
              {r}D
            </button>
          ))}
        </div>
        <p className="label-mono text-muted-foreground">{inWindow.length} readings</p>
      </div>
      {inWindow.length < 2 ? (
        <StateBox kind="warming" className="mt-3 h-[180px] justify-center">
          Warming up — the line appears after two readings in this window
        </StateBox>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="mt-3 h-[180px] w-full border border-border bg-surface"
          role="img"
          aria-label={`Stars over the last ${range} days: ${minY.toLocaleString("en-US")} to ${maxY.toLocaleString("en-US")} across ${inWindow.length} readings`}
        >
          <defs>
            <pattern id="unobserved" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" className="stroke-border" strokeWidth="2" />
            </pattern>
          </defs>
          {unobserved > 1 ? <rect x="0" y="0" width={unobserved} height={H} fill="url(#unobserved)" /> : null}
          <polygon points={`${x(first!.t).toFixed(1)},${H} ${coords.join(" ")} ${W},${H}`} className="fill-signal/15" />
          <polyline points={coords.join(" ")} fill="none" className="stroke-signal" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <p className="label-mono mt-2 flex justify-between text-muted-foreground">
        <span>{day(start)}</span>
        <span>{day(now)}</span>
      </p>
    </div>
  );
}

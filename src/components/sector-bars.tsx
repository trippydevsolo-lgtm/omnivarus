import { useI18n, useT } from "@/i18n";
import { formatNumber } from "@/i18n/number";
// A plain bar chart of sectors: one row per sector, a bar for the chosen reading and the number
// written beside it, so the chart reads the same to a screen reader as it does by eye.
// Bars sit on an axis drawn above them: 0 to 100% for the rising share, and 0 to a round number
// at or above the largest sector for the repo count. Momentum is relative: typical momentum is low
// in every sector (the top one sits near 2 of 100), so on a 0 to 100 track every bar would be a
// sliver. Its bars are scaled to the top sector instead, and the axis and the note under the chart
// both say so and give the top value out of 100, so a full bar never reads as a full score.
import { Link } from "@tanstack/react-router";

import { hueStyle } from "@/components/repo-bits";
import { NewTag } from "@/components/new-tag";
import type { SectorHeat } from "@/lib/sector-heat";
import { cn } from "@/lib/utils";

export const SECTOR_METRICS = ["median", "rising", "count"] as const;
export type SectorMetric = (typeof SECTOR_METRICS)[number];

export const risingShare = (s: SectorHeat) =>
  s.measured > 0 ? Math.round((s.rising / s.measured) * 100) : 0;

export function metricValue(s: SectorHeat, m: SectorMetric): number {
  if (m === "rising") return risingShare(s);
  if (m === "count") return s.count;
  return s.median;
}

export function metricText(s: SectorHeat, m: SectorMetric, tag = "en"): string {
  if (m === "rising") return `${risingShare(s)}%`;
  if (m === "count") return formatNumber(s.count, tag);
  return s.median.toFixed(1);
}

/** The round number at or above `v` on a 1, 2, 2.5, 5 ladder, so axis ticks read cleanly. */
export function niceCeil(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Momentum bars are relative to the top sector; the other readings sit on a real scale. */
export const isRelative = (m: SectorMetric) => m === "median";

/** Where the axis ends for a reading: the top sector for momentum, 100 for the rising share,
 * a round number at or above the largest sector for the repo count. */
export function axisMax(heat: SectorHeat[], m: SectorMetric): number {
  if (m === "rising") return 100;
  const top = Math.max(0, ...heat.map((s) => metricValue(s, m)));
  if (m === "median") return top > 0 ? top : 1;
  return niceCeil(top);
}

/** Bar width in percent of the track: 0 draws nothing, any reading above 0 stays visible. */
export function barWidth(v: number, max: number): number {
  if (!(v > 0) || !(max > 0)) return 0;
  return Math.min(100, Math.max(1, (v / max) * 100));
}

const ROW_GRID =
  "grid grid-cols-[minmax(0,8.5rem)_1fr_3.5rem] items-center gap-3 px-1 sm:grid-cols-[minmax(0,11rem)_1fr_4rem]";

export function SectorBars({
  heat,
  metric,
  label,
  compact = false,
}: {
  heat: SectorHeat[];
  metric: SectorMetric;
  /** The list's accessible name, e.g. "Median momentum by sector". */
  label: string;
  compact?: boolean;
}) {
  const { tag } = useI18n();
  const tr = useT();
  const rows = [...heat].sort(
    (a, b) => metricValue(b, metric) - metricValue(a, metric) || a.sector.localeCompare(b.sector),
  );
  const max = axisMax(heat, metric);
  const unit = metric === "rising" ? "%" : "";
  const relative = isRelative(metric);
  const ticks = relative
    ? ["0", "", tr("Top {value}", { value: max.toFixed(1) })]
    : [0, max / 2, max].map((t) => `${formatNumber(t, tag)}${unit}`);
  return (
    <div>
      {/* The axis, for the eye only: each row already writes its number out. */}
      <div className={cn(ROW_GRID, "mb-1")} aria-hidden="true">
        <span />
        <span className="num relative block h-4 text-[0.6875rem] leading-4 text-muted-foreground">
          <span className="absolute left-0">{ticks[0]}</span>
          <span className="absolute left-1/2 -translate-x-1/2">{ticks[1]}</span>
          <span className="absolute right-0">{ticks[2]}</span>
        </span>
        <span />
      </div>
      <ol aria-label={label} className={cn("grid", compact ? "gap-1" : "gap-1.5")}>
        {rows.map((s) => {
          const v = metricValue(s, metric);
          const width = barWidth(v, max);
          return (
            <li key={s.sector} style={hueStyle(s.sector)}>
              <Link
                to="/sector/$name"
                params={{ name: s.sector }}
                className={cn(
                  ROW_GRID,
                  "group transition-colors hover:bg-accent",
                  compact ? "min-h-8" : "min-h-11",
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="hue-text font-sans leading-tight sm:truncate text-xs font-bold uppercase sm:text-sm">
                    {s.sector}
                  </span>
                  <NewTag sector={s.sector} className="text-signal" />
                </span>
                <span className="track relative block h-2" aria-hidden="true">
                  {!relative && (
                    <span className="absolute inset-y-0 left-1/2 w-px bg-muted-foreground/40" />
                  )}
                  <span
                    className="hue-bg relative block h-full opacity-80 group-hover:opacity-100"
                    style={{ width: `${width}%` }}
                  />
                </span>
                <span className="num text-right text-sm">{metricText(s, metric, tag)}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

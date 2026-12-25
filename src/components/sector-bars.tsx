import { useI18n } from "@/i18n";
import { formatNumber } from "@/i18n/number";
// A plain bar chart of sectors: one row per sector, a bar for the chosen reading and the number
// written beside it, so the chart reads the same to a screen reader as it does by eye.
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
  const rows = [...heat].sort(
    (a, b) => metricValue(b, metric) - metricValue(a, metric) || a.sector.localeCompare(b.sector),
  );
  const max = Math.max(0, ...rows.map((s) => metricValue(s, metric)));
  return (
    <ol aria-label={label} className={cn("grid", compact ? "gap-1" : "gap-1.5")}>
      {rows.map((s) => {
        const v = metricValue(s, metric);
        const width = max > 0 ? Math.max(2, (v / max) * 100) : 0;
        return (
          <li key={s.sector} style={hueStyle(s.sector)}>
            <Link
              to="/sector/$name"
              params={{ name: s.sector }}
              className={cn(
                "group grid grid-cols-[minmax(0,8.5rem)_1fr_3.5rem] items-center gap-3 px-1 transition-colors hover:bg-accent sm:grid-cols-[minmax(0,11rem)_1fr_4rem]",
                compact ? "min-h-8" : "min-h-11",
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="hue-text font-display leading-tight sm:truncate text-xs font-bold uppercase sm:text-sm">
                  {s.sector}
                </span>
                <NewTag sector={s.sector} className="text-signal" />
              </span>
              <span className="block h-2 bg-border" aria-hidden="true">
                <span
                  className="hue-bg block h-full opacity-80 group-hover:opacity-100"
                  style={{ width: `${width}%` }}
                />
              </span>
              <span className="num text-right text-sm">{metricText(s, metric, tag)}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

import { NewTag } from "@/components/new-tag";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { hueStyle } from "@/components/repo-bits";
import { sectorHeatQuery } from "@/lib/radar.queries";
import type { SectorHeat } from "@/lib/sector-heat";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

import { fixed1 } from "@/lib/signals";
type Fallback = { sector: string; count: number }[];

const GRID = "mt-8 grid grid-cols-1 border-l border-t border-border sm:grid-cols-2 lg:grid-cols-4";

export function HeatTile({
  s,
  rank,
  maxMedian,
  className,
}: {
  s: SectorHeat;
  rank: number;
  maxMedian: number;
  className?: string | undefined;
}) {
  const tr = useT();
  const share = s.measured > 0 ? Math.round((s.rising / s.measured) * 100) : 0;
  // Square root so a quiet sector still shows a little colour next to a loud one.
  const heat = 0.25 + 0.75 * Math.sqrt(maxMedian > 0 ? s.median / maxMedian : 0);
  return (
    <li className={cn("relative border-b border-r border-border bg-background", className)}>
      <Link
        to="/sector/$name"
        params={{ name: s.sector }}
        style={hueStyle(s.sector)}
        className="fx-spot group block min-h-[13.5rem] p-4 transition-colors hover:bg-accent sm:p-5"
      >
        <span
          aria-hidden="true"
          className="hue-bg absolute inset-y-0 left-0 w-1"
          style={{ opacity: heat }}
        />
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            <span className="hue-text truncate font-display text-sm font-bold uppercase">
              {s.sector}
            </span>
            <NewTag sector={s.sector} className="text-signal" />
          </span>
          <span className="label-mono shrink-0 text-muted-foreground">#{rank}</span>
        </span>
        <span className="mt-3 flex items-baseline gap-2">
          <span className="num text-2xl">{s.median.toFixed(1)}</span>
          <span className="label-mono text-muted-foreground">{tr("median momentum")}</span>
        </span>
        <span className="mt-3 block h-1 bg-border" aria-hidden="true">
          <span className="hue-bg block h-full opacity-80" style={{ width: `${share}%` }} />
        </span>
        <span className="label-mono mt-2 block text-muted-foreground">
          {s.measured > 0
            ? tr("{rising} of {measured} up in 24h", { rising: s.rising, measured: s.measured })
            : tr("No 24h readings yet")}
        </span>
        <span className="mt-3 block border-t border-border pt-3">
          <span className="label-mono block text-muted-foreground">{tr("Loudest")}</span>
          {s.loudest ? (
            <span className="mt-1 flex min-w-0 items-baseline gap-1.5 font-mono text-sm group-hover:text-signal">
              <span className="min-w-0 truncate">
                {s.loudest.owner}/{s.loudest.name}
              </span>
              <span className="shrink-0 text-muted-foreground">· {fixed1(s.loudest.momentum)}</span>
            </span>
          ) : (
            <span className="mt-1 block text-sm text-muted-foreground">—</span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** Shown until the heat reading arrives, or if it fails: honest tracked counts, nothing ranked as "hot". */
function CountTile({
  sector,
  count,
  className,
}: {
  sector: string;
  count: number;
  className?: string | undefined;
}) {
  const tr = useT();
  return (
    <li className={cn("relative border-b border-r border-border bg-background", className)}>
      <Link
        to="/sector/$name"
        params={{ name: sector }}
        style={hueStyle(sector)}
        className="fx-spot block min-h-[13.5rem] p-4 transition-colors hover:bg-accent sm:p-5"
      >
        <span aria-hidden="true" className="hue-bg absolute inset-y-0 left-0 w-1 opacity-40" />
        <span className="flex min-w-0 items-center gap-2">
          <span className="hue-text truncate font-display text-sm font-bold uppercase">
            {sector}
          </span>
          <NewTag sector={sector} className="text-signal" />
        </span>
        <span className="num mt-3 block text-2xl">{count}</span>
        <span className="label-mono text-muted-foreground">{tr("repos tracked")}</span>
      </Link>
    </li>
  );
}

export function SectorHeatGrid({
  heat,
  fallback,
  showAll,
  limit: max,
}: {
  heat: SectorHeat[];
  fallback: Fallback;
  showAll: boolean;
  /** How many tiles a preview shows; ignored with showAll. */
  limit?: number | undefined;
}) {
  const limit = showAll ? Infinity : (max ?? 8);
  if (heat.length === 0) {
    return (
      <ul id="sector-grid" className={cn(GRID, showAll && "xl:grid-cols-5")}>
        {fallback.slice(0, limit).map((f, i) => (
          <CountTile
            key={f.sector}
            sector={f.sector}
            count={f.count}
            className={!showAll && max === undefined && i >= 6 ? "max-md:hidden" : undefined}
          />
        ))}
      </ul>
    );
  }
  const maxMedian = Math.max(0, ...heat.map((h) => h.median));
  return (
    <ol id="sector-grid" className={cn(GRID, showAll && "xl:grid-cols-5")}>
      {heat.slice(0, limit).map((s, i) => (
        <HeatTile
          key={s.sector}
          s={s}
          rank={i + 1}
          maxMedian={maxMedian}
          className={!showAll && max === undefined && i >= 6 ? "max-md:hidden" : undefined}
        />
      ))}
    </ol>
  );
}

export function SectorHeatBoard({
  fallback,
  showAll,
  limit,
}: {
  fallback: Fallback;
  showAll: boolean;
  limit?: number | undefined;
}) {
  const { data } = useQuery(sectorHeatQuery);
  return (
    <SectorHeatGrid heat={data?.heat ?? []} fallback={fallback} showAll={showAll} limit={limit} />
  );
}

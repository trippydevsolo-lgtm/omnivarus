import { NewTag } from "@/components/new-tag";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { hueStyle } from "@/components/repo-bits";
import { sectorHeatQuery } from "@/lib/radar.queries";
import type { SectorHeat } from "@/lib/sector-heat";
import { cn } from "@/lib/utils";

import { useNum, useT } from "@/i18n";
import { ArrowUpRight } from "lucide-react";
import { SectorRing } from "@/components/sector-icon";

import { fixed1 } from "@/lib/signals";
type Fallback = { sector: string; count: number }[];

// Separate cards on the page (card system, 1 Jan 2027): one matte surface each, no shared frame.
const GRID = "mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4";
// The landing preview on a phone: one swipe row instead of six tiles stacked down the page.
const SWIPE =
  "max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-3";
const SWIPE_TILE = "max-sm:w-[82%] max-sm:shrink-0 max-sm:snap-start";
/** Tile classes in a preview: every tile swipes on a phone; tablets keep six, wide screens all. */
const previewTile = (i: number) => cn(SWIPE_TILE, i >= 6 && "sm:max-md:hidden");

/** Sector card: rank tab, icon and name, three figures, and the loudest repo in the footer.
 *  The whole card opens the sector page. */
export function HeatTile({
  s,
  rank,
  className,
}: {
  s: SectorHeat;
  rank: number;
  /** Kept for callers; the card no longer tints by heat (colour stays off the surface). */
  maxMedian?: number;
  className?: string | undefined;
}) {
  const tr = useT();
  const num = useNum();
  return (
    <li style={hueStyle(s.sector)} className={cn("card row-tap card-feature", className)}>
      <span className="flex h-6 items-start justify-between gap-2">
        <span className="card-tab" data-tone={rank === 1 ? "signal" : undefined}>
          #{rank}
        </span>
        <NewTag sector={s.sector} className="mt-1 mr-5 text-signal" />
      </span>
      <span className="flex min-w-0 items-center gap-3 px-4 pt-4 sm:px-5">
        <SectorRing sector={s.sector} />
        <Link
          to="/sector/$name"
          params={{ name: s.sector }}
          className="row-link hue-text min-w-0 font-sans text-sm font-bold uppercase"
        >
          <span className="line-clamp-2 break-words">{s.sector}</span>
          <span className="sr-only"> {tr("sector")}</span>
        </Link>
      </span>
      <dl className="card-stats px-4 pt-5 pb-4 sm:px-5 [&>div]:flex [&>div]:flex-col grid-cols-[auto_auto_auto] justify-between [&_dd]:whitespace-nowrap [&_dt]:mb-auto xl:[&_dd]:text-xl max-[22rem]:[&_dd]:text-xl">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Median momentum")}</dt>
          <dd className="num-display mt-1 text-2xl">{s.median.toFixed(1)}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Rising 24h")}</dt>
          <dd className="num-display mt-1 text-2xl">
            {s.measured > 0 ? (
              <>
                {num(s.rising)}
                <span className="text-xs text-muted-foreground">/{num(s.measured)}</span>
              </>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Repos")}</dt>
          <dd className="num-display mt-1 text-2xl">{num(s.count)}</dd>
        </div>
      </dl>
      <span className="card-foot px-4 py-3 sm:px-5">
        <span className="min-w-0">
          <span className="label-mono block text-muted-foreground">{tr("Loudest repo")}</span>
          {s.loudest ? (
            <span className="mt-0.5 flex min-w-0 items-baseline gap-1.5 font-mono text-xs">
              <span className="min-w-0 truncate">
                {s.loudest.owner}/{s.loudest.name}
              </span>
              <span className="shrink-0 text-muted-foreground">· {fixed1(s.loudest.momentum)}</span>
            </span>
          ) : (
            <span className="mt-0.5 block text-xs text-muted-foreground">—</span>
          )}
        </span>
        <span className="btn-cut" aria-hidden="true">
          {tr("Open")} <ArrowUpRight className="size-3" />
        </span>
      </span>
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
  const num = useNum();
  return (
    <li style={hueStyle(sector)} className={cn("card row-tap card-feature", className)}>
      <span className="flex h-6 items-start justify-end gap-2">
        <NewTag sector={sector} className="mt-1 mr-5 text-signal" />
      </span>
      <span className="flex min-w-0 items-center gap-3 px-4 pt-4 sm:px-5">
        <SectorRing sector={sector} />
        <Link
          to="/sector/$name"
          params={{ name: sector }}
          className="row-link hue-text min-w-0 font-sans text-sm font-bold uppercase"
        >
          <span className="line-clamp-2 break-words">{sector}</span>
          <span className="sr-only"> {tr("sector")}</span>
        </Link>
      </span>
      <dl className="card-stats px-4 pt-5 pb-4 sm:px-5 [&>div]:flex [&>div]:flex-col grid-cols-[auto_auto_auto] justify-between [&_dd]:whitespace-nowrap [&_dt]:mb-auto xl:[&_dd]:text-xl max-[22rem]:[&_dd]:text-xl">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Repos")}</dt>
          <dd className="num-display mt-1 text-2xl">{num(count)}</dd>
        </div>
      </dl>
      <span className="card-foot px-4 py-3 sm:px-5">
        <span className="label-mono min-w-0 truncate text-muted-foreground">
          {tr("Reading every sector…")}
        </span>
        <span className="btn-cut" aria-hidden="true">
          {tr("Open")} <ArrowUpRight className="size-3" />
        </span>
      </span>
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
  const tr = useT();
  const limit = showAll ? Infinity : (max ?? 8);
  const swipe = !showAll && max === undefined;
  if (heat.length === 0) {
    return (
      <ul
        id="sector-grid"
        className={cn(GRID, showAll && "min-[90rem]:grid-cols-5", swipe && SWIPE)}
        {...(swipe ? { tabIndex: 0, "aria-label": tr("Sectors, swipe for more") } : {})}
      >
        {fallback.slice(0, limit).map((f, i) => (
          <CountTile
            key={f.sector}
            sector={f.sector}
            count={f.count}
            className={!showAll && max === undefined ? previewTile(i) : undefined}
          />
        ))}
      </ul>
    );
  }
  const maxMedian = Math.max(0, ...heat.map((h) => h.median));
  return (
    <ol
      id="sector-grid"
      className={cn(GRID, showAll && "min-[90rem]:grid-cols-5", swipe && SWIPE)}
      {...(swipe ? { tabIndex: 0, "aria-label": tr("Sectors, swipe for more") } : {})}
    >
      {heat.slice(0, limit).map((s, i) => (
        <HeatTile
          key={s.sector}
          s={s}
          rank={i + 1}
          maxMedian={maxMedian}
          className={!showAll && max === undefined ? previewTile(i) : undefined}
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

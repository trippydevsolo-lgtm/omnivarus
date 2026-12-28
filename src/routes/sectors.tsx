import { useSuspenseQuery } from "@tanstack/react-query";
import { previewText, shareImage } from "@/lib/feeds";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { z } from "zod";

import { Breadcrumbs, DocsLink, PageHeader, StateBox } from "@/components/kit";
import { NewTag } from "@/components/new-tag";
import { PageTabs } from "@/components/page-tabs";
import { hueStyle } from "@/components/repo-bits";
import { RouteError } from "@/components/route-states";
import {
  SECTOR_METRICS,
  SectorBars,
  risingShare,
  type SectorMetric,
} from "@/components/sector-bars";
import { SectorHeatGrid } from "@/components/sector-heat";
import { msg, useT, useNum } from "@/i18n";
import { sectorHeatQuery } from "@/lib/radar.queries";
import type { SectorHeat } from "@/lib/sector-heat";
import { SECTOR_NAMES } from "@/lib/sectors";
import { cn } from "@/lib/utils";

const DESCRIPTION = `All ${SECTOR_NAMES.length} sectors Omnivarus tracks on GitHub, ranked by the momentum of their typical repo: as heat tiles, a sortable table or a chart. Flagged and adult repos left out.`;

const VIEWS = ["heat", "table", "chart"] as const;
type View = (typeof VIEWS)[number];
const TABLE_SORTS = ["median", "count", "rising", "name"] as const;
type TableSort = (typeof TABLE_SORTS)[number];

const searchSchema = z.object({
  view: z.enum(VIEWS).optional().catch(undefined),
  sort: z.enum(TABLE_SORTS).optional().catch(undefined),
  asc: z.boolean().optional().catch(undefined),
  metric: z.enum(SECTOR_METRICS).optional().catch(undefined),
});

export const Route = createFileRoute("/sectors")({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(sectorHeatQuery),
  head: ({ match }) => {
    const s = match.search as z.infer<typeof searchSchema>;
    const variant = !!s.view || !!s.sort || !!s.asc || !!s.metric;
    const title = "Sectors: where open source is moving — Omnivarus";
    return {
      meta: [
        { title },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: previewText(title) },
        { property: "og:description", content: previewText(DESCRIPTION) },
        { property: "og:type", content: "website" },
        ...shareImage("/api/public/og/sectors", "Sectors on Omnivarus"),
        ...(variant ? [{ name: "robots", content: "noindex, follow" }] : []),
      ],
    };
  },
  component: SectorsPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("Sectors could not load. Try again shortly.")}</RouteError>
  ),
});

const METRIC_LABELS: Record<SectorMetric, string> = {
  median: "Median momentum",
  rising: "Share up in 24h",
  count: "Repos tracked",
};

function sortRows(heat: SectorHeat[], sort: TableSort, asc: boolean): SectorHeat[] {
  const key = (s: SectorHeat): number | string =>
    sort === "count"
      ? s.count
      : sort === "rising"
        ? risingShare(s)
        : sort === "name"
          ? s.sector
          : s.median;
  const rows = [...heat].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    const d = typeof x === "string" ? x.localeCompare(y as string) : (y as number) - x;
    return d || a.sector.localeCompare(b.sector);
  });
  // Names read A to Z by default; numbers high to low. "asc" flips either.
  return asc ? rows.reverse() : rows;
}

function SectorsPage() {
  const num = useNum();
  const tr = useT();
  const search = Route.useSearch();
  const view: View = search.view ?? "heat";
  const { data } = useSuspenseQuery({ ...sectorHeatQuery, initialData: Route.useLoaderData() });
  const heat = data?.heat ?? [];
  const unsorted = data?.unsorted ?? 0;
  const missing = SECTOR_NAMES.length - heat.length;
  const tracked = heat.reduce((n, s) => n + s.count, 0);

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Sectors")}</span>
          </Breadcrumbs>
        }
        label={
          unsorted > 0
            ? tr("{repos} repos in {n} sectors · {m} not sorted yet", {
                n: SECTOR_NAMES.length,
                repos: num(tracked),
                m: num(unsorted),
              })
            : tr("{repos} repos in {n} sectors", {
                n: SECTOR_NAMES.length,
                repos: num(tracked),
              })
        }
        title={tr("Sectors")}
        intro={tr(
          "Every sector Omnivarus tracks, ranked by median momentum: the typical repo rather than the loudest one, so a single breakout can't carry a whole sector. Flagged and adult-content repos are left out of every count.",
        )}
      >
        {unsorted > 0 ? (
          <p className="mt-3">
            <Link
              to="/screener"
              search={{ sector: "Uncatalogued" }}
              className="underline underline-offset-4 hover:text-foreground"
            >
              {tr("See the {n} repos not sorted into a sector yet", {
                n: num(unsorted),
              })}
            </Link>
          </p>
        ) : null}
        <p className="mt-3">
          <DocsLink to="sectors">
            {tr("How sectors are sorted / what they don't tell you")}
          </DocsLink>
        </p>
      </PageHeader>

      <PageTabs
        className="mt-8"
        label={tr("Sector views")}
        current={view}
        tabs={[
          { id: "heat", label: tr("Heat"), to: "/sectors", search: {} },
          { id: "table", label: tr("Table"), to: "/sectors", search: { view: "table" } },
          { id: "chart", label: tr("Chart"), to: "/sectors", search: { view: "chart" } },
        ]}
      />

      {heat.length === 0 ? (
        <StateBox kind="warming" className="mt-8">
          {tr(
            "Sector readings aren't ready yet. They refresh every few minutes; try again shortly.",
          )}
        </StateBox>
      ) : view === "table" ? (
        <SectorTable heat={heat} sort={search.sort ?? "median"} asc={!!search.asc} />
      ) : view === "chart" ? (
        <SectorChart heat={heat} metric={search.metric ?? "median"} />
      ) : (
        <SectorHeatGrid heat={heat} fallback={[]} showAll />
      )}

      {heat.length > 0 && missing > 0 ? (
        <p className="label-mono mt-6 text-muted-foreground">
          {missing === 1
            ? tr("1 sector has no tracked repos yet, so it isn't ranked.")
            : tr("{n} sectors have no tracked repos yet, so they aren't ranked.", { n: missing })}
        </p>
      ) : null}
    </div>
  );
}

function SectorTable({ heat, sort, asc }: { heat: SectorHeat[]; sort: TableSort; asc: boolean }) {
  const tr = useT();
  const num = useNum();
  const rows = sortRows(heat, sort, asc);
  const rankOf = new Map(heat.map((s, i) => [s.sector, i + 1]));
  const head = (id: TableSort, label: string, right = false) => {
    const on = sort === id;
    const nextAsc = on ? !asc : false;
    const Icon = (id === "name" ? !asc : asc) ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        aria-sort={on ? ((id === "name" ? !asc : asc) ? "ascending" : "descending") : "none"}
        className={cn("px-3 py-2 font-normal", right && "text-right")}
      >
        <Link
          to="/sectors"
          search={{
            view: "table",
            sort: id === "median" ? undefined : id,
            asc: nextAsc ? true : undefined,
          }}
          replace
          resetScroll={false}
          className={cn(
            "label-mono inline-flex min-h-9 items-center gap-1 hover:text-signal",
            on ? "text-signal" : "text-muted-foreground",
          )}
        >
          {label}
          {on ? <Icon className="size-3" aria-hidden="true" /> : null}
        </Link>
      </th>
    );
  };
  return (
    <div className="mt-8 overflow-x-auto border border-border">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">
          {tr("Sectors with their tracked repos, median momentum and 24-hour readings")}
        </caption>
        <thead className="border-b border-border bg-surface text-left">
          <tr>
            <th scope="col" className="label-mono px-3 py-2 font-normal text-muted-foreground">
              #
            </th>
            {head("name", tr("Sector"))}
            {head("count", tr("Repos"), true)}
            {head("median", tr("Median momentum"), true)}
            {head("rising", tr("Up in 24h"), true)}
            <th scope="col" className="label-mono px-3 py-2 font-normal text-muted-foreground">
              {tr("Loudest")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.sector}
              style={hueStyle(s.sector)}
              className="border-b border-border last:border-b-0"
            >
              <td className="label-mono px-3 py-2 text-muted-foreground">{rankOf.get(s.sector)}</td>
              <td className="px-3 py-2">
                <span className="flex items-center gap-2">
                  <Link
                    to="/sector/$name"
                    params={{ name: s.sector }}
                    className="hue-text inline-flex min-h-9 items-center font-display text-sm font-bold uppercase hover:underline"
                  >
                    {s.sector}
                  </Link>
                  <NewTag sector={s.sector} className="text-signal" />
                </span>
              </td>
              <td className="num px-3 py-2 text-right">{num(s.count)}</td>
              <td className="num px-3 py-2 text-right">{s.median.toFixed(1)}</td>
              <td className="px-3 py-2 text-right">
                {s.measured > 0 ? (
                  <>
                    <span className="num">{risingShare(s)}%</span>
                    <span className="label-mono block text-muted-foreground">
                      {tr("{rising} of {measured}", {
                        rising: num(s.rising),
                        measured: num(s.measured),
                      })}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="max-w-[14rem] px-3 py-2">
                {s.loudest ? (
                  <Link
                    to="/repo/$owner/$name"
                    params={{ owner: s.loudest.owner, name: s.loudest.name }}
                    className="block truncate font-mono text-sm hover:text-signal"
                  >
                    {s.loudest.owner}/{s.loudest.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectorChart({ heat, metric }: { heat: SectorHeat[]; metric: SectorMetric }) {
  const tr = useT();
  return (
    <div className="mt-8">
      <nav aria-label={tr("Chart reading")}>
        <ul className="flex flex-wrap gap-1.5">
          {SECTOR_METRICS.map((m) => (
            <li key={m}>
              <Link
                to="/sectors"
                search={{ view: "chart", metric: m === "median" ? undefined : m }}
                replace
                resetScroll={false}
                aria-current={metric === m ? "true" : undefined}
                className={cn("chip min-h-9", metric === m && "border-signal text-signal")}
              >
                {tr(METRIC_LABELS[m])}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-6 border border-border bg-background p-3 sm:p-4">
        <SectorBars
          heat={heat}
          metric={metric}
          label={tr("{metric} by sector", { metric: tr(METRIC_LABELS[metric]) })}
        />
      </div>
      <p className="label-mono mt-3 text-muted-foreground">
        {metric === "rising"
          ? tr("Share of repos with a measured 24-hour reading that gained stars.")
          : metric === "count"
            ? tr("Unflagged repos tracked in each sector.")
            : tr("Momentum of the sector's typical repo, 0 to 100.")}
      </p>
    </div>
  );
}

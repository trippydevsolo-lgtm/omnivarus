import { previewText, shareImage } from "@/lib/feeds";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { Breadcrumbs, DocsLink, PageHeader, StateBox, T } from "@/components/kit";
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
import { SectorTreemap } from "@/components/sector-treemap";
import { SectorIntelTable } from "@/components/sector-intel-table";
import { msg, useT, useNum } from "@/i18n";
import { sectorHeatQuery, sectorHistoryQuery, sectorIntelQuery } from "@/lib/radar.queries";
import { INTEL_FILTERS, INTEL_SORTS, MAX_COMPARE, WINDOWS } from "@/lib/sector-intel";
import { HISTORY_METRICS } from "@/lib/sector-history";
import { SectorHistoryChart } from "@/components/sector-history-chart";
import type { SectorHeat } from "@/lib/sector-heat";
import { SECTOR_NAMES } from "@/lib/sectors";
import { cn } from "@/lib/utils";

const DESCRIPTION = `All ${SECTOR_NAMES.length} sectors Omnivarus tracks on GitHub, ranked by the momentum of their typical repo: as a sortable table, heat tiles or a chart. Flagged and adult repos left out.`;

/** Table first: it opens when no view is named. `?view=table` from older links still works. */
const VIEWS = ["table", "heat", "chart"] as const;
type View = (typeof VIEWS)[number];
const SECTOR_SET = new Set<string>(SECTOR_NAMES);

/** Sectors picked to compare, shared by every view: known names only, at most four, no repeats. */
const selSchema = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => {
    const list = (Array.isArray(v) ? v : v.split(",")).map((s) => s.trim());
    return [...new Set(list.filter((s) => SECTOR_SET.has(s)))].slice(0, MAX_COMPARE);
  })
  .optional()
  .catch(undefined);

const searchSchema = z.object({
  view: z.enum(VIEWS).optional().catch(undefined),
  sort: z.enum(INTEL_SORTS).optional().catch(undefined),
  asc: z.boolean().optional().catch(undefined),
  metric: z.enum(SECTOR_METRICS).optional().catch(undefined),
  q: z.string().max(60).optional().catch(undefined),
  has: z.enum(INTEL_FILTERS).optional().catch(undefined),
  sel: selSchema,
  w: z.enum(WINDOWS).optional().catch(undefined),
  hm: z.enum(HISTORY_METRICS).optional().catch(undefined),
});

export const Route = createFileRoute("/sectors")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ view: search.view }),
  loader: async ({ context, deps }) => {
    // Heatmap and Table read the sector intelligence too: fetch it with the page, not after it,
    // and never let it fail the page (each view shows its own error).
    const [heat, intel, history] = await Promise.all([
      context.queryClient.ensureQueryData(sectorHeatQuery),
      deps.view === "chart"
        ? undefined
        : context.queryClient.ensureQueryData(sectorIntelQuery).catch(() => undefined),
      deps.view === "chart"
        ? context.queryClient.ensureQueryData(sectorHistoryQuery).catch(() => undefined)
        : undefined,
    ]);
    return { heat, intel, history };
  },
  head: ({ match }) => {
    const s = match.search as z.infer<typeof searchSchema>;
    const variant =
      (!!s.view && s.view !== "table") ||
      !!s.sort ||
      !!s.asc ||
      !!s.metric ||
      !!s.q ||
      !!s.has ||
      !!s.sel ||
      !!s.w ||
      !!s.hm;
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

function SectorsPage() {
  const num = useNum();
  const tr = useT();
  const search = Route.useSearch();
  const view: View = search.view ?? "table";
  const { data } = useSuspenseQuery({
    ...sectorHeatQuery,
    initialData: Route.useLoaderData().heat,
  });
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
          { id: "table", label: tr("Table"), to: "/sectors", search: {} },
          { id: "heat", label: tr("Heat"), to: "/sectors", search: { view: "heat" } },
          { id: "chart", label: tr("Chart"), to: "/sectors", search: { view: "chart" } },
        ]}
      />

      {heat.length === 0 ? (
        <StateBox kind="warming" className="mt-8">
          {tr(
            "Sector readings aren't ready yet. They refresh every few minutes; try again shortly.",
          )}
        </StateBox>
      ) : view === "heat" ? (
        <HeatmapView search={search} />
      ) : view === "chart" ? (
        <>
          <HistoryView search={search} />
          <SectorChart heat={heat} metric={search.metric ?? "median"} />
        </>
      ) : (
        <IntelTableView search={search} />
      )}

      {heat.length > 0 && missing > 0 ? (
        <p className="mt-6 max-w-prose text-xs leading-relaxed text-muted-foreground">
          {missing === 1
            ? tr("1 sector has no tracked repos yet, so it isn't ranked.")
            : tr("{n} sectors have no tracked repos yet, so they aren't ranked.", { n: missing })}
        </p>
      ) : null}
    </div>
  );
}

function HistoryView({ search }: { search: z.infer<typeof searchSchema> }) {
  const tr = useT();
  const history = Route.useLoaderData().history;
  const q = useQuery({ ...sectorHistoryQuery, ...(history ? { initialData: history } : {}) });
  if (q.isPending)
    return (
      <StateBox kind="loading" className="mt-8">
        {tr("Reading sector history…")}
      </StateBox>
    );
  if (q.isError)
    return (
      <StateBox kind="error" className="mt-8" onRetry={() => void q.refetch()}>
        {tr("Sector history could not load.")}
      </StateBox>
    );
  if (q.data.rows.length === 0)
    return (
      <StateBox kind="warming" className="mt-8">
        {tr(
          "Sector history is being filled in from stored star readings, one day every ten minutes. Check back shortly.",
        )}
      </StateBox>
    );
  return (
    <SectorHistoryChart
      rows={q.data.rows}
      metric={search.hm ?? "gained"}
      selected={search.sel ?? []}
    />
  );
}

function SectorChart({ heat, metric }: { heat: SectorHeat[]; metric: SectorMetric }) {
  const tr = useT();
  const cur = Route.useSearch();
  return (
    <div className="mt-10">
      <h2 className="font-sans text-base font-bold uppercase">{tr("Today, by sector")}</h2>
      <nav aria-label={tr("Chart reading")} className={cn(T.bar, "mt-3")}>
        <ul className="flex flex-wrap gap-1.5">
          {SECTOR_METRICS.map((m) => (
            <li key={m}>
              <Link
                to="/sectors"
                search={{ ...cur, view: "chart", metric: m === "median" ? undefined : m }}
                replace
                resetScroll={false}
                aria-current={metric === m ? "true" : undefined}
                className={cn("chip min-h-9", metric === m && "is-on border-signal")}
              >
                {tr(METRIC_LABELS[m])}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="card mt-4 p-3 sm:p-4">
        <SectorBars
          heat={heat}
          metric={metric}
          label={tr("{metric} by sector", { metric: tr(METRIC_LABELS[metric]) })}
        />
      </div>
      <p className="mt-3 max-w-prose text-xs leading-relaxed text-muted-foreground">
        {metric === "rising"
          ? tr("Share of repos with a measured 24-hour reading that gained stars.")
          : metric === "count"
            ? tr("Unflagged repos tracked in each sector.")
            : tr(
                "Momentum of the sector's typical repo, out of 100. Bars are scaled to the top sector, {top} of 100, so a full bar means the leader, not a full score.",
                { top: Math.max(0, ...heat.map((s) => s.median)).toFixed(1) },
              )}
      </p>
    </div>
  );
}

/** The Table reads Sector Intelligence on its own, so the Heat view never pays for it. */
/** The reading the page was served with, so the first client render matches the server's. */
function useIntel() {
  const intel = Route.useLoaderData().intel;
  return useQuery({ ...sectorIntelQuery, ...(intel ? { initialData: intel } : {}) });
}

function HeatmapView({ search }: { search: z.infer<typeof searchSchema> }) {
  const tr = useT();
  const q = useIntel();
  if (q.isPending)
    return (
      <StateBox kind="loading" className="mt-8">
        {tr("Reading every sector…")}
      </StateBox>
    );
  if (q.isError || !q.data)
    return (
      <StateBox kind="error" className="mt-8" onRetry={() => void q.refetch()}>
        {tr("Sector readings could not load.")}
      </StateBox>
    );
  return (
    <SectorTreemap
      sectors={q.data.sectors}
      window={search.w ?? "24h"}
      selected={search.sel ?? []}
      readAt={q.data.readAt}
    />
  );
}

function IntelTableView({ search }: { search: z.infer<typeof searchSchema> }) {
  const tr = useT();
  const q = useIntel();
  if (q.isPending)
    return (
      <StateBox kind="loading" className="mt-8">
        {tr("Reading every sector…")}
      </StateBox>
    );
  if (q.isError)
    return (
      <StateBox kind="error" className="mt-8" onRetry={() => void q.refetch()}>
        {tr("Sector readings could not load.")}
      </StateBox>
    );
  if (q.data.sectors.length === 0)
    return (
      <StateBox kind="warming" className="mt-8">
        {tr("Sector readings aren't ready yet. They refresh every few minutes; try again shortly.")}
      </StateBox>
    );
  return <SectorIntelTable data={q.data.sectors} readAt={q.data.readAt} search={search} />;
}

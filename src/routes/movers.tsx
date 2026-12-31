import { useSuspenseQuery } from "@tanstack/react-query";
import { Count } from "@/components/count";
import { previewText, shareImage } from "@/lib/feeds";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { Breadcrumbs, DocsLink, PageHeader, StateBox } from "@/components/kit";
import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";
import { RepoHover, SectorChip, Spark } from "@/components/repo-bits";
import { RouteError } from "@/components/route-states";
import { msg, useT, useNum } from "@/i18n";
import { MOVER_SORTS } from "@/lib/movers";
import { moversQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "The GitHub repos that gained the most stars in the last 7 days, from Omnivarus's own hourly readings. Measured growth only, never estimates; flagged and adult repos left out.";

const searchSchema = z.object({
  sector: z
    .string()
    .max(60)
    .optional()
    .catch(undefined)
    .transform((s) => (s && SECTOR_NAMES.includes(s) ? s : undefined)),
  sort: z.enum(MOVER_SORTS).optional().catch(undefined),
  asc: z.boolean().optional().catch(undefined),
  page: z.number().int().min(1).max(10_000).optional().catch(undefined),
});

const depsOf = (s: z.infer<typeof searchSchema>) => ({
  sector: s.sector ?? null,
  sort: s.sort ?? ("gain" as const),
  asc: !!s.asc,
  page: s.page ?? 1,
});

const SORT_LABELS: Record<(typeof MOVER_SORTS)[number], string> = {
  gain: "Stars gained",
  pct: "% growth",
};

export const Route = createFileRoute("/movers")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => depsOf(search),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(moversQuery(deps)),
  head: ({ match }) => {
    const search = match.search as { sector?: string; sort?: string; asc?: boolean; page?: number };
    const sector = search.sector;
    const variant = !!sector || !!search.sort || !!search.asc || (search.page ?? 1) > 1;
    const title = sector
      ? `Weekly movers in ${sector} — Omnivarus`
      : "Weekly movers: most stars gained this week — Omnivarus";
    return {
      meta: [
        { title },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: previewText(title) },
        { property: "og:description", content: previewText(DESCRIPTION) },
        { property: "og:type", content: "website" },
        ...shareImage("/api/public/og/movers", "Weekly movers on Omnivarus"),
        ...(variant ? [{ name: "robots", content: "noindex, follow" }] : []),
      ],
    };
  },
  component: MoversPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("Weekly movers could not load. Try again shortly.")}</RouteError>
  ),
});

const day = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function MoversPage() {
  const tr = useT();
  const fmt = useNum();
  const search = Route.useSearch();
  const deps = depsOf(search);
  const { sector } = search;
  const navigate = useNavigate({ from: "/movers" });
  const { data } = useSuspenseQuery({ ...moversQuery(deps), initialData: Route.useLoaderData() });
  const go = (page: number) => {
    void navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }) });
    document.getElementById("movers-list")?.scrollIntoView({ block: "start" });
  };
  const set = (next: { sort?: "gain" | "pct"; asc?: boolean }) =>
    void navigate({
      search: (prev) => {
        const sort = next.sort ?? prev.sort;
        const asc = next.asc ?? prev.asc;
        return {
          ...prev,
          sort: sort === "gain" ? undefined : sort,
          asc: asc ? true : undefined,
          page: undefined,
        };
      },
    });
  const btn = (on: boolean) =>
    cn(
      "label-mono inline-flex min-h-11 items-center gap-1.5 border px-3 transition-colors md:min-h-9",
      on
        ? "border-signal text-signal"
        : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
    );
  const at = new Date(data.at).getTime();

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Weekly movers")}</span>
          </Breadcrumbs>
        }
        label={tr("{from} to {to} · from our own readings", {
          from: day(at - 7 * 86_400_000),
          to: day(at),
        })}
        title={tr("Weekly movers")}
        intro={tr(
          "The repos that gained the most stars in the last 7 days. Every number comes from readings Omnivarus took itself; a repo whose week isn't fully measured yet is left out rather than estimated. Flagged and adult-content repos never show, and community boosts don't count.",
        )}
      >
        <p className="mt-3">
          <DocsLink to="movers">{tr("How movers are counted / what they don't tell you")}</DocsLink>
        </p>
      </PageHeader>

      <nav aria-label={tr("Filter by sector")} className="mt-8">
        <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <li>
            <Link
              to="/movers"
              search={{ sort: search.sort, asc: search.asc }}
              aria-current={!sector ? "page" : undefined}
              className={cn(
                "chip min-h-9 shrink-0 whitespace-nowrap",
                !sector && "border-signal text-signal",
              )}
            >
              {tr("All sectors")}
            </Link>
          </li>
          {data.sectors.map((s) => (
            <li key={s.sector}>
              <Link
                to="/movers"
                search={{ sector: s.sector, sort: search.sort, asc: search.asc }}
                aria-current={sector === s.sector ? "page" : undefined}
                className={cn(
                  "chip min-h-9 shrink-0 whitespace-nowrap",
                  sector === s.sector && "border-signal text-signal",
                )}
              >
                {s.sector} <span className="text-foreground">{fmt(s.count)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div
        id="movers-list"
        className="mt-4 flex scroll-mt-[calc(var(--header-h)+0.75rem)] flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex" role="group" aria-label={tr("Sort by")}>
            {MOVER_SORTS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={deps.sort === key}
                onClick={() => set({ sort: key })}
                className={btn(deps.sort === key)}
              >
                {tr(SORT_LABELS[key])}
              </button>
            ))}
          </div>
          <OrderToggle asc={deps.asc} onChange={(asc) => set({ asc })} />
        </div>
        <Pager
          page={data.page}
          pages={data.pages}
          onPage={go}
          label={tr("Weekly movers pages, top")}
          compact
        />
      </div>

      <div className="panel mt-3">
        {data.movers.length === 0 ? (
          <StateBox className="border-0">
            {tr("No measured gains in this sector this week yet.")}
          </StateBox>
        ) : (
          <ol aria-label={tr("Weekly movers")} className="xl:grid xl:grid-cols-2">
            {data.movers.map((r, i) => (
              <li
                key={r.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] xl:odd:border-r xl:[&:nth-child(odd):nth-last-child(2)]:border-b-0"
              >
                <span className="num-display min-w-7 text-lg tabular-nums text-muted-foreground">
                  {String(deps.asc ? data.total - (data.offset + i) : data.offset + i + 1).padStart(
                    2,
                    "0",
                  )}
                </span>
                <RepoHover repo={r}>
                  <Link
                    to="/repo/$owner/$name"
                    params={{ owner: r.owner, name: r.name }}
                    className="group min-w-0"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {r.avatar_url ? (
                        <img
                          src={`${r.avatar_url}&s=48`}
                          alt=""
                          width={20}
                          height={20}
                          loading="lazy"
                          className="avatar size-5 shrink-0"
                        />
                      ) : null}
                      <span className="truncate font-mono text-sm group-hover:text-signal">
                        <span className="text-muted-foreground max-sm:sr-only">{r.owner}/</span>
                        {r.name}
                      </span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      {r.sector ? <SectorChip sector={r.sector} /> : null}
                      <span className="label-mono text-muted-foreground">
                        ★ <Count n={r.starsWeekAgo} /> → <Count n={r.stars} />
                      </span>
                    </span>
                  </Link>
                </RepoHover>
                <span className="hidden sm:block">
                  <Spark points={r.spark} />
                </span>
                <span className="flex flex-col items-end gap-1 text-right">
                  <span className="num text-base text-signal">+{fmt(r.gain7d)} ★</span>
                  <span className="label-mono text-muted-foreground">
                    {r.v7d > 0 && r.v7d < 0.05
                      ? "<0.1"
                      : `+${r.v7d >= 100 ? Math.round(r.v7d) : r.v7d.toFixed(1)}`}
                    %
                  </span>
                  {r.callN ? (
                    <Link
                      to="/calls/$n"
                      params={{ n: String(r.callN) }}
                      className="label-mono inline-flex min-h-6 items-center border border-signal/50 px-1.5 text-signal hover:bg-signal/10"
                    >
                      {tr("Called #{n}", { n: r.callN })}
                    </Link>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <Pager
        page={data.page}
        pages={data.pages}
        onPage={go}
        label={tr("Weekly movers pages, bottom")}
        className="mt-4"
      />
      <p className="label-mono mt-3 text-muted-foreground">
        {data.total === 0
          ? tr("Refreshed every few minutes")
          : tr(
              "{from}–{to} of {total} repos with a measured gain this week · refreshed every few minutes",
              {
                from: fmt(data.offset + 1),
                to: fmt(data.offset + data.movers.length),
                total: fmt(data.total),
              },
            )}
      </p>
    </div>
  );
}

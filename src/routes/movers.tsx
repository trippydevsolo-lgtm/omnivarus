import { useSuspenseQuery } from "@tanstack/react-query";
import { Count } from "@/components/count";
import { previewText, shareImage } from "@/lib/feeds";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { Breadcrumbs, DocsLink, PageHeader, StateBox, T } from "@/components/kit";
import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";
import { ArrowUpRight } from "lucide-react";
import { CompareButton } from "@/components/compare-tray";
import { RepoHover, SectorChip, Spark, WatchButton } from "@/components/repo-bits";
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
  gain: msg("Stars gained"),
  pct: msg("% growth"),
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
        ? "is-on border-signal"
        : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
    );
  const at = new Date(data.at).getTime();
  const statLabel = (on: boolean) => cn("label-mono", on ? "text-signal" : "text-muted-foreground");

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
                !sector && "is-on border-signal",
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
                  sector === s.sector && "is-on border-signal",
                )}
              >
                {s.sector} <span className="text-foreground">{fmt(s.count)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div id="movers-list" className="mt-4 scroll-mt-[calc(var(--header-h)+0.75rem)]">
        <div className={cn(T.bar, "flex-row flex-wrap items-center")}>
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
        <div className="mt-3 flex justify-end">
          <Pager
            page={data.page}
            pages={data.pages}
            onPage={go}
            label={tr("Weekly movers pages, top")}
            compact
          />
        </div>
      </div>

      {data.movers.length === 0 ? (
        <div className="card mt-3">
          <StateBox className="border-0">
            {tr("No measured gains in this sector this week yet.")}
          </StateBox>
        </div>
      ) : (
        <ol
          aria-label={tr("Weekly movers")}
          className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
          data-testid="movers-cards"
        >
          {data.movers.map((r, i) => {
            const rank = deps.asc ? data.total - (data.offset + i) : data.offset + i + 1;
            const pct =
              r.v7d > 0 && r.v7d < 0.05
                ? "<0.1"
                : `+${r.v7d >= 100 ? Math.round(r.v7d) : r.v7d.toFixed(1)}`;
            return (
              <li key={r.id} className="min-w-0">
                <article className="card row-tap h-full">
                  <span className="flex h-6 items-start gap-1">
                    <span className="card-tab num">#{String(rank).padStart(2, "0")}</span>
                    {r.callN ? (
                      <Link
                        to="/calls/$n"
                        params={{ n: String(r.callN) }}
                        className="card-tab hover:brightness-125"
                        data-tone="signal"
                      >
                        {tr("Called #{n}", { n: r.callN })}
                      </Link>
                    ) : null}
                  </span>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 pt-3">
                    <RepoHover repo={r}>
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: r.owner, name: r.name }}
                        className="group min-w-0"
                      >
                        <span className="flex min-w-0 items-start gap-2">
                          {r.avatar_url ? (
                            <img
                              src={`${r.avatar_url}&s=48`}
                              alt=""
                              width={20}
                              height={20}
                              loading="lazy"
                              className="avatar mt-px size-5 shrink-0"
                            />
                          ) : null}
                          <span className="min-w-0 font-mono text-sm break-words group-hover:text-signal">
                            <span className="text-muted-foreground">{r.owner}/</span>
                            <wbr />
                            {r.name}
                          </span>
                        </span>
                        {r.sector ? (
                          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <SectorChip sector={r.sector} />
                          </span>
                        ) : null}
                      </Link>
                    </RepoHover>
                    <span className="flex shrink-0 flex-col gap-1.5">
                      <WatchButton fullName={r.full_name} />
                      <CompareButton fullName={r.full_name} />
                    </span>
                  </div>
                  <dl className="card-stats mt-auto px-4 pt-4 pb-4">
                    <div>
                      <dt className={statLabel(deps.sort === "gain")}>{tr("Stars gained")}</dt>
                      <dd className="mt-1 font-mono text-sm tabular-nums text-signal">
                        <span className="whitespace-nowrap">
                          +{fmt(r.gain7d)}
                          <span className="max-sm:hidden"> ★</span>
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className={statLabel(deps.sort === "pct")}>{tr("% growth")}</dt>
                      <dd className="mt-1 font-mono text-sm tabular-nums">{pct}%</dd>
                    </div>
                    <div>
                      <dt className="label-mono text-muted-foreground">{tr("Stars")}</dt>
                      <dd className="mt-1 font-mono text-sm tabular-nums">
                        <Count n={r.stars} />
                      </dd>
                      <dd className="label-mono mt-0.5 break-words text-muted-foreground">
                        {tr("Week ago")} <Count n={r.starsWeekAgo} />
                      </dd>
                    </div>
                  </dl>
                  <div className="card-foot px-4 py-3">
                    <Spark points={r.spark} />
                    {/* The name above is the card's link for keyboards and screen readers; this is
                        a bigger target for a mouse or a thumb, so it stays out of the tab order. */}
                    <Link
                      to="/repo/$owner/$name"
                      params={{ owner: r.owner, name: r.name }}
                      tabIndex={-1}
                      className="btn-cut min-h-11 md:pointer-fine:min-h-9"
                    >
                      {tr("Open")} <ArrowUpRight className="size-3" aria-hidden="true" />
                      <span className="sr-only"> {r.full_name}</span>
                    </Link>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}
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

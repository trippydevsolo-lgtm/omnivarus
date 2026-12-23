import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LayoutGrid, List } from "lucide-react";
import { useRef } from "react";
import { z } from "zod";

import { BuilderCard, BuilderRow } from "@/components/builder-card";

import { FollowButton } from "@/components/follow-button";
import { FollowersBoard } from "@/components/followers-board";
import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox, T } from "@/components/kit";
import { PageTabs } from "@/components/page-tabs";
import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";
import { SectorChip } from "@/components/repo-bits";
import { RISING_RATIO, momentumYardstick } from "@/lib/builders";
import { authorsQuery, buildersQuery, followersQuery } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
const PAGE_SIZE = 25;

/** Builders' pages, each its own address via ?tab= (Ranked has none, so old links still land there). */
const TABS = [
  ["ranked", msg("Ranked")],
  ["rising", msg("Rising")],
  ["moves", msg("Builder moves")],
  ["followers", msg("Followers trending")],
] as const;
type BuildersTab = (typeof TABS)[number][0];

const reduceMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const Route = createFileRoute("/authors")({
  validateSearch: z.object({
    tab: z.string().optional(),
    view: z.enum(["list", "cards"]).optional().catch(undefined),
    page: z.number().int().min(1).optional().catch(undefined),
    /** True lists the ranking lowest momentum first. Order only; ranks stay the same. */
    asc: z.boolean().optional().catch(undefined),
    /** True brings back builders whose repos are all adult content; hidden by default. */
    adult: z.boolean().optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ adult: search.adult ?? false }),
  loader: async ({ context, deps }) => {
    const [authors, builders, follows] = await Promise.all([
      context.queryClient.ensureQueryData(authorsQuery(deps.adult)),
      context.queryClient.ensureQueryData(buildersQuery),
      // Followers trending is its own tab: if it fails, the momentum list still loads.
      context.queryClient.ensureQueryData(followersQuery).catch(() => {
        context.queryClient.setQueryData(followersQuery.queryKey, []);
        return [];
      }),
    ]);
    return { authors, builders, follows };
  },
  head: () => ({
    meta: [
      { title: "Builders — Omnivarus" },
      {
        name: "description",
        content:
          "The people and organisations whose open-source repositories carry the most momentum right now.",
      },
      { property: "og:title", content: "Builders — Omnivarus" },
      {
        property: "og:description",
        content: "Builders ranked by the combined momentum of their repositories.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Authors,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("Authors could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: () => null,
});

function Authors() {
  const tr = useT();
  const loaded = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const adult = search.adult ?? false;
  const { data } = useSuspenseQuery({ ...authorsQuery(adult), initialData: loaded.authors });
  const { data: builders } = useSuspenseQuery({ ...buildersQuery, initialData: loaded.builders });
  const { data: follows } = useSuspenseQuery({ ...followersQuery, initialData: loaded.follows });
  const tab = TABS.some(([id]) => id === search.tab) ? (search.tab as BuildersTab) : "ranked";
  const cards = search.view === "cards";
  const yardstick = momentumYardstick(data.map((a) => a.momentum));
  const podium = data.slice(0, 3);
  const pages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const page = Math.min(search.page ?? 1, pages);
  const offset = (page - 1) * PAGE_SIZE;
  const asc = !!search.asc;
  // Lowest first only flips the order; each builder keeps their momentum rank.
  const ordered = asc ? [...data].reverse() : data;
  const shown = ordered.slice(offset, offset + PAGE_SIZE);
  const rankOf = (i: number) => (asc ? data.length - (offset + i) : offset + i + 1);
  const listTop = useRef<HTMLDivElement>(null);
  const goPage = (p: number) => {
    void navigate({
      search: (prev) => ({ ...prev, page: p === 1 ? undefined : p }),
      resetScroll: false,
    });
    listTop.current?.scrollIntoView({
      block: "start",
      behavior: reduceMotion() ? "auto" : "smooth",
    });
  };
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Builders")}</span>
          </Breadcrumbs>
        }
        label={tr("The builders behind the code")}
        title={tr("Builders")}
        intro={tr(
          "People and organisations ranked by the combined momentum of their tracked repositories. One runaway repo can put an author on top; several steady ones can too.",
        )}
      >
        <Link to="/graph" className="btn-line mt-6">
          {tr("Open the builder graph")}
        </Link>
      </PageHeader>

      <PageTabs
        label={tr("Builders pages")}
        tabs={TABS.map(([id, label]) => ({
          id,
          label: tr(label),
          to: "/authors",
          search: id === "ranked" ? {} : { tab: id },
        }))}
        current={tab}
        className="mt-8"
      />

      {tab === "followers" ? (
        <div className="mt-10">
          <FollowersBoard rows={follows} />
        </div>
      ) : (
        <>
          <div className="mt-10 max-w-4xl">
            {tab === "rising" ? (
              <Panel
                level={2}
                title={tr("Rising builders")}
                info="risingBuilder"
                note={tr(
                  "A builder is rising when their newest repo gains stars at least {risingRatio}× faster than the middle of their older tracked repos.",
                  { risingRatio: RISING_RATIO },
                )}
              >
                {builders.rising.length === 0 ? (
                  <StateBox>
                    {tr("No builder's newest repo is outrunning their own history right now.")}
                  </StateBox>
                ) : (
                  <ul className="border border-border">
                    {builders.rising.map((r) => (
                      <li
                        key={r.owner}
                        className="row-tap grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0 hover:bg-surface/60"
                      >
                        <div className="min-w-0">
                          <Link
                            to="/author/$login"
                            params={{ login: r.owner }}
                            className="row-link flex min-w-0 items-center gap-2 hover:text-signal"
                          >
                            {r.avatar_url ? (
                              <img
                                src={`${r.avatar_url}&s=48`}
                                alt=""
                                width={20}
                                height={20}
                                loading="lazy"
                                className="size-5 shrink-0"
                              />
                            ) : null}
                            <span className="truncate font-mono text-sm">{r.owner}</span>
                          </Link>
                          <Link
                            to="/repo/$owner/$name"
                            params={{ owner: r.owner, name: r.name }}
                            className="row-above mt-0.5 block truncate py-1 text-xs text-muted-foreground hover:text-signal"
                          >
                            {tr("Newest: {name}", { name: r.name })} · {r.rate.toFixed(1)}{" "}
                            {tr("stars/day vs")} {r.median.toFixed(1)} {tr("usual")}
                          </Link>
                        </div>
                        <div className="row-above flex items-center gap-3">
                          <span className="num text-lg text-signal">×{r.ratio.toFixed(1)}</span>
                          <FollowButton login={r.owner} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            ) : null}
            {tab === "moves" ? (
              <Panel
                level={2}
                title={tr("Builder moves")}
                note={tr(
                  "A builder with 1,000+ followers starting a repo under 30 days old, or making their first commits to an existing one. Moves count toward that repo's Early Signal.",
                )}
              >
                {builders.moves.length === 0 ? (
                  <StateBox kind="warming">
                    {tr(
                      "Warming up. Moves show here as Omnivarus reads each repo's recent commits, a few repos every hour.",
                    )}
                  </StateBox>
                ) : (
                  <ul className="border border-border">
                    {builders.moves.map((m) => (
                      <li
                        key={`${m.login}/${m.repo.full_name}`}
                        className="border-b border-border p-3 last:border-b-0"
                      >
                        <p className="min-w-0 break-words text-sm">
                          <Link
                            to="/author/$login"
                            params={{ login: m.login }}
                            className="font-mono text-signal hover:underline"
                          >
                            {m.login}
                          </Link>{" "}
                          {m.move}{" "}
                          <Link
                            to="/repo/$owner/$name"
                            params={{ owner: m.repo.owner, name: m.repo.name }}
                            className="font-mono underline underline-offset-4 hover:text-signal"
                          >
                            {m.repo.full_name}
                          </Link>
                        </p>
                        <p className="label-mono mt-1 text-muted-foreground">
                          {m.followers !== null ? `${formatCompact(m.followers)} followers · ` : ""}
                          {tr("seen")} {m.moved_at.slice(0, 10)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            ) : null}
          </div>

          {tab === "ranked" ? (
            <>
              <div
                ref={listTop}
                className="mt-12 flex scroll-mt-28 flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <h2 className="label-mono text-signal">{tr("// Ranked by combined momentum")}</h2>
                  <p className="label-mono mt-1 text-muted-foreground">
                    {data.length.toLocaleString("en-US")} {tr("builders")}
                    {pages > 1
                      ? ` · ${(offset + 1).toLocaleString("en-US")}–${(offset + shown.length).toLocaleString("en-US")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <OrderToggle
                    asc={asc}
                    onChange={(next) =>
                      void navigate({
                        search: (prev) => ({ ...prev, asc: next || undefined, page: undefined }),
                        resetScroll: false,
                      })
                    }
                  />
                  <label className="label-mono inline-flex min-h-11 items-center gap-2 text-muted-foreground md:min-h-9">
                    <input
                      type="checkbox"
                      checked={!adult}
                      onChange={(e) =>
                        void navigate({
                          search: (prev) => ({
                            ...prev,
                            adult: e.target.checked ? undefined : true,
                            page: undefined,
                          }),
                          resetScroll: false,
                        })
                      }
                      className="size-4 accent-(--color-signal)"
                    />
                    {tr("Hide adult content")}
                  </label>
                  <DocsLink to="adult-content">{tr("How the adult filter works")}</DocsLink>
                  <div
                    role="group"
                    aria-label={tr("Layout")}
                    className="hidden items-center md:inline-flex"
                  >
                    {(
                      [
                        [undefined, "Table", List],
                        ["cards", "Cards", LayoutGrid],
                      ] as const
                    ).map(([v, label, Icon]) => (
                      <Link
                        key={label}
                        to="/authors"
                        search={(prev) => ({ ...prev, view: v })}
                        resetScroll={false}
                        aria-current={search.view === v ? "true" : undefined}
                        className={cn(
                          "label-mono inline-flex min-h-9 items-center gap-1.5 border px-3 transition-colors",
                          search.view === v
                            ? "border-signal text-signal"
                            : "border-border/60 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Icon className="size-3.5" aria-hidden="true" /> {label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
              <Pager
                page={page}
                pages={pages}
                onPage={goPage}
                label={tr("Builders pages, top")}
                className="mt-6"
                compact
              />

              {data.length === 0 ? (
                <StateBox className="mt-10">{tr("No authors catalogued yet.")}</StateBox>
              ) : (
                <>
                  {page === 1 && (
                    <ol className="mt-10 hidden grid-cols-1 border-l border-t border-border md:grid md:grid-cols-3">
                      {podium.map((a, i) => (
                        <li
                          key={a.owner}
                          className="border-b border-r border-border bg-surface p-6"
                        >
                          <p className="font-display text-5xl font-black text-outline">
                            {String(i + 1).padStart(2, "0")}
                          </p>
                          <div className="mt-4 flex min-w-0 items-center gap-3">
                            {a.avatar_url ? (
                              <img
                                src={`${a.avatar_url}&s=128`}
                                alt=""
                                width={56}
                                height={56}
                                className="size-14 shrink-0 border border-border"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <Link
                                to="/author/$login"
                                params={{ login: a.owner }}
                                className="block truncate font-display text-xl font-bold hover:text-signal"
                              >
                                {a.owner}
                              </Link>
                              <SectorChip sector={a.top_sector} />
                            </div>
                          </div>
                          <p className="num mt-4 text-3xl text-signal">{a.momentum.toFixed(1)}</p>
                          <p className="label-mono text-muted-foreground">
                            {tr("combined momentum · {repos}", { repos: a.repos })}{" "}
                            {a.repos === 1 ? "repo" : "repos"}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Phone in list view: compact rows */}
                  {!cards ? (
                    <ol
                      aria-label={tr("Builders ranked by combined momentum")}
                      className="list-fade mt-6 border-t border-border md:hidden"
                    >
                      {shown.map((a, i) => (
                        <BuilderRow key={a.owner} author={a} rank={rankOf(i)} />
                      ))}
                    </ol>
                  ) : null}

                  {/* Cards view, every screen: builder cards */}
                  <ol
                    aria-label={tr("Builders ranked by combined momentum")}
                    className={cn(
                      "list-fade mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
                      !cards && "hidden",
                    )}
                  >
                    {shown.map((a, i) => (
                      <BuilderCard
                        key={a.owner}
                        author={a}
                        rank={rankOf(i)}
                        yardstick={yardstick}
                      />
                    ))}
                  </ol>

                  {/* Tablet and up in table view */}
                  <div className={cn(T.wrap, "mt-6 hidden", !cards && "md:block")}>
                    <table className={T.table}>
                      <caption className="sr-only">
                        {tr("Builders with their loudest repo, repo count, stars and momentum")}
                      </caption>
                      <thead className={T.head}>
                        <tr className={T.headRow}>
                          <th scope="col" className={`${T.th} w-10`}>
                            #
                          </th>
                          <th scope="col" className={T.th}>
                            {tr("Author")}
                          </th>
                          <th scope="col" className={T.th}>
                            {tr("Loudest repo")}
                          </th>
                          <th scope="col" className={T.thNum}>
                            {tr("Repos")}
                          </th>
                          <th scope="col" className={T.thNum}>
                            {tr("Stars")}
                          </th>
                          <th scope="col" className={T.thNum}>
                            {tr("Momentum")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="list-fade">
                        {shown.map((a, i) => (
                          <tr key={a.owner} className={T.row}>
                            <td className={`${T.td} font-mono tabular-nums text-muted-foreground`}>
                              {rankOf(i)}
                            </td>
                            <td className={`${T.td} max-w-[14rem]`}>
                              <Link
                                to="/author/$login"
                                params={{ login: a.owner }}
                                className="flex min-w-0 items-center gap-2 hover:text-signal"
                              >
                                {a.avatar_url ? (
                                  <img
                                    src={`${a.avatar_url}&s=48`}
                                    alt=""
                                    width={20}
                                    height={20}
                                    loading="lazy"
                                    className="size-5 shrink-0"
                                  />
                                ) : null}
                                <span className="truncate font-mono">{a.owner}</span>
                              </Link>
                            </td>
                            <td className={`${T.td} max-w-[14rem]`}>
                              <Link
                                to="/repo/$owner/$name"
                                params={{ owner: a.owner, name: a.top_repo }}
                                className="block truncate font-mono text-muted-foreground hover:text-signal"
                              >
                                {a.top_repo}
                              </Link>
                            </td>
                            <td className={T.tdNum}>{a.repos}</td>
                            <td className={T.tdNum}>{formatCompact(a.stars)}</td>
                            <td className={`${T.td} num text-right`}>{a.momentum.toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pager
                    page={page}
                    pages={pages}
                    onPage={goPage}
                    label={tr("Builders pages")}
                    className="mt-6"
                  />
                </>
              )}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

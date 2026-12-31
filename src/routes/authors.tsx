import { AdultListGate } from "@/components/adult-gate";
import { Count } from "@/components/count";
import { previewText } from "@/lib/feeds";
import { RouteError } from "@/components/route-states";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { LayoutGrid, List, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { BuilderCard, BuilderRow } from "@/components/builder-card";

import { FollowButton } from "@/components/follow-button";
import { FollowersBoard } from "@/components/followers-board";
import { OwnerMatches } from "@/components/owner-matches";
import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox, T } from "@/components/kit";
import { PageTabs } from "@/components/page-tabs";
import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";
import { SectorChip } from "@/components/repo-bits";
import { RISING_RATIO } from "@/lib/builders";
import type { getBuilders } from "@/lib/builders.functions";
import type { getAuthorsPage } from "@/lib/radar.functions";
import { ownerQuery } from "@/lib/owner-search";
import { authorsQuery, buildersQuery, followersQuery, ownerSearchQuery } from "@/lib/radar.queries";
import { fixed1 } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { msg, useT, useNum } from "@/i18n";

/** Builders' pages, each its own address via ?tab= (Ranked has none, so old links still land there). */
const TABS = [
  ["ranked", msg("Ranked")],
  ["rising", msg("Rising")],
  ["moves", msg("Builder moves")],
  ["followers", msg("Most followed")],
] as const;
type BuildersTab = (typeof TABS)[number][0];
const tabOf = (t: string | undefined): BuildersTab =>
  TABS.some(([id]) => id === t) ? (t as BuildersTab) : "ranked";

/** Each tab's own page title, search description and intro line, so a shared tab link says what it shows. */
const TAB_META: Record<BuildersTab, { title: string; description: string; intro: string }> = {
  ranked: {
    title: "Builders — Omnivarus",
    description: "Builders ranked by the momentum of their best tracked repository.",
    intro: msg(
      "People and organisations ranked by the momentum of their best tracked repository, the same top repo their profile shows. Owning more repos doesn't move anyone up.",
    ),
  },
  rising: {
    title: "Rising builders — Omnivarus",
    description:
      "Builders whose newest repo is gaining stars much faster than their older tracked repos usually do.",
    intro: msg(
      "Builders whose newest repo is gaining stars much faster than their older tracked repos usually do. It spots a fast start, not who is biggest.",
    ),
  },
  moves: {
    title: "Builder moves — Omnivarus",
    description:
      "Builders with 1,000+ GitHub followers starting a new repo or making their first commits to an existing one.",
    intro: msg(
      "Builders with 1,000+ GitHub followers starting a new repo or making their first commits to an existing one. Bots and AI co-author tags are left out.",
    ),
  },
  followers: {
    title: "Most followed builders — Omnivarus",
    description: "Builders with the most follows from Omnivarus members.",
    intro: msg(
      "Builders with the most follows from Omnivarus members. Only follows made while signed in are counted, and only the totals are shown, never who follows whom. GitHub follower counts are a separate number, shown on each builder's page.",
    ),
  },
};

// What a tab shows when its data is not needed: each tab reads only its own data.
type Ranking = Awaited<ReturnType<typeof getAuthorsPage>>;
type BuildersData = Awaited<ReturnType<typeof getBuilders>>;
const NO_RANKING: Ranking = {
  total: 0,
  page: 1,
  pages: 1,
  offset: 0,
  rows: [],
  podium: [],
  yardstick: 0,
};
const NO_BUILDERS: BuildersData = { rising: [], moves: [] };

/** One decimal for display; the page-language formatter adds the grouping (2,632.2) and drops ".0". */
const round1 = (n: number) => Math.round(n * 10) / 10;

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
  loaderDeps: ({ search }) => ({
    tab: tabOf(search.tab),
    adult: search.adult ?? false,
    page: search.page ?? 1,
    asc: search.asc ?? false,
  }),
  loader: async ({ context, deps }) => {
    // Each tab reads only what it shows, so the Ranked page no longer waits on the Rising,
    // Builder moves and Followers reads.
    const q = context.queryClient;
    const [authors, builders, follows] = await Promise.all([
      deps.tab === "ranked"
        ? q.ensureQueryData(authorsQuery(deps.adult, deps.page, deps.asc))
        : null,
      deps.tab === "rising" || deps.tab === "moves" ? q.ensureQueryData(buildersQuery) : null,
      deps.tab === "followers"
        ? q.ensureQueryData(followersQuery).catch(() => {
            q.setQueryData(followersQuery.queryKey, []);
            return [];
          })
        : null,
    ]);
    return { authors, builders, follows };
  },
  head: ({ match }) => {
    const m = TAB_META[tabOf((match.search as { tab?: string }).tab)];
    return {
      meta: [
        { title: m.title },
        { name: "description", content: m.description },
        { property: "og:title", content: previewText(m.title) },
        { property: "og:description", content: previewText(m.description) },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Authors,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("Authors could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: () => null,
});

/** Finds a builder by login and links to their profile. Local to the page; the URL doesn't change. */
function BuilderSearch() {
  const tr = useT();
  const go = useNavigate();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);
  // Same query as the match list below, so Enter opens the top match the list already shows.
  const owner = ownerQuery(q);
  const { data: matches } = useQuery({ ...ownerSearchQuery(owner), enabled: !!owner });
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const top = matches?.[0];
    if (top && ownerQuery(text) === owner) {
      void go({ to: "/author/$login", params: { login: top.login } });
    }
  };
  return (
    <form role="search" className="mt-8 max-w-2xl" onSubmit={onSubmit}>
      <label className="block">
        <span className="label-mono mb-1 block text-muted-foreground">{tr("Find a builder")}</span>
        <span className="flex min-h-11 items-center gap-3 border border-border bg-background px-3 focus-within:border-signal">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            name="builder-q"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tr("GitHub login, e.g. anomalyco")}
            autoComplete="off"
            spellCheck={false}
            className="h-11 min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden placeholder:text-muted-foreground"
          />
        </span>
      </label>
      <OwnerMatches q={q} sayNone />
    </form>
  );
}

function Authors() {
  const num = useNum();
  const tr = useT();
  const loaded = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const adult = search.adult ?? false;
  const asc = !!search.asc;
  const tab = tabOf(search.tab);
  // The server sends only this page of the ranking, plus the podium, total and yardstick.
  const { data: ranking = NO_RANKING } = useQuery({
    ...authorsQuery(adult, search.page ?? 1, asc),
    initialData: () => loaded.authors ?? undefined,
    enabled: tab === "ranked",
  });
  const { data: builders = NO_BUILDERS } = useQuery({
    ...buildersQuery,
    initialData: () => loaded.builders ?? undefined,
    enabled: tab === "rising" || tab === "moves",
  });
  const { data: follows = [] } = useQuery({
    ...followersQuery,
    initialData: () => loaded.follows ?? undefined,
    enabled: tab === "followers",
  });
  const cards = search.view === "cards";
  const { yardstick, podium, pages, page, offset, total, rows: shown } = ranking;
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
        intro={tr(TAB_META[tab].intro)}
      >
        <Link to="/graph" className="btn-line mt-6">
          {tr("Open the builder graph")}
        </Link>
      </PageHeader>

      <BuilderSearch />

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
                  <ul className="panel">
                    {builders.rising.map((r) => (
                      <li
                        key={r.owner}
                        className="row-tap grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0 hover:bg-foreground/5"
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
                                className="avatar size-5 shrink-0"
                              />
                            ) : null}
                            <span className="truncate font-mono text-sm">{r.owner}</span>
                          </Link>
                          <Link
                            to="/repo/$owner/$name"
                            params={{ owner: r.owner, name: r.name }}
                            className="row-above mt-0.5 block py-1 text-xs text-muted-foreground hover:text-signal"
                          >
                            <span className="block truncate">
                              {tr("Newest: {name}", { name: r.name })}
                            </span>
                            {/* Both speeds on their own line, never cut: on a phone the old single
                                line truncated before the usual speed. */}
                            <span className="num block">
                              {tr("{rate} stars/day vs {usual} usual", {
                                rate: num(round1(r.rate)),
                                usual: num(round1(r.median)),
                              })}
                            </span>
                          </Link>
                        </div>
                        <div className="row-above flex items-center gap-3">
                          <span className="num-display text-lg text-signal">
                            ×{num(round1(r.ratio))}
                          </span>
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
                  <ul className="panel">
                    {builders.moves.map((m) => (
                      <li
                        key={`${m.login}/${m.repo.full_name}`}
                        className="border-b border-border p-3 last:border-b-0"
                      >
                        <p className="min-w-0 break-words text-sm">
                          <Link
                            to="/author/$login"
                            params={{ login: m.login }}
                            className="inline-flex min-h-11 items-center break-all font-mono text-signal hover:underline md:pointer-fine:min-h-0"
                          >
                            {m.login}
                          </Link>{" "}
                          {m.move}{" "}
                          <Link
                            to="/repo/$owner/$name"
                            params={{ owner: m.repo.owner, name: m.repo.name }}
                            className="inline-flex min-h-11 items-center break-all font-mono underline underline-offset-4 hover:text-signal md:pointer-fine:min-h-0"
                          >
                            {m.repo.full_name}
                          </Link>
                        </p>
                        <p className="label-mono mt-1 text-muted-foreground">
                          {m.followers !== null ? (
                            <>
                              <Count n={m.followers} /> followers ·{" "}
                            </>
                          ) : (
                            ""
                          )}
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
                className="mt-12 flex scroll-mt-[calc(var(--header-h)+1.375rem)] flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <h2 className="label-mono text-muted-foreground">
                    {tr("// Ranked by best repo")}
                  </h2>
                  <p className="label-mono mt-1 text-muted-foreground">
                    {num(total)} {tr("builders")}
                    {pages > 1 ? ` · ${num(offset + 1)}–${num(offset + shown.length)}` : ""}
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
                  <label className="label-mono inline-flex min-h-11 cursor-pointer items-center gap-2 text-muted-foreground md:min-h-9">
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
                      className="size-5 accent-(--color-signal)"
                    />
                    {tr("Hide adult content")}
                  </label>
                  <DocsLink to="adult-content">{tr("How the adult filter works")}</DocsLink>
                  <AdultListGate
                    active={adult}
                    onNo={() =>
                      void navigate({
                        search: (prev) => ({ ...prev, adult: undefined, page: undefined }),
                        replace: true,
                      })
                    }
                  />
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

              {total === 0 ? (
                <StateBox className="mt-10">{tr("No authors catalogued yet.")}</StateBox>
              ) : (
                <>
                  {page === 1 && (
                    <ol className="panel mt-10 hidden grid-cols-1 md:grid md:grid-cols-3">
                      {podium.map((a, i) => (
                        <li key={a.owner} className="p-6 shadow-[-1px_-1px_0_0_var(--border)]">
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
                                className="avatar size-14 shrink-0"
                              />
                            ) : null}
                            <div className="min-w-0">
                              <Link
                                to="/author/$login"
                                params={{ login: a.owner }}
                                className="display-sm block truncate hover:text-signal"
                              >
                                {a.owner}
                              </Link>
                              <SectorChip sector={a.top_sector} />
                            </div>
                          </div>
                          <p className="num-display mt-4 text-3xl text-signal">
                            {fixed1(a.momentum)}
                          </p>
                          <p className="label-mono text-muted-foreground">
                            {tr("best repo momentum")} ·{" "}
                            {a.repos === 1 ? tr("1 repo") : tr("{n} repos", { n: a.repos })}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Phone in list view: compact rows */}
                  {!cards ? (
                    <ol
                      aria-label={tr("Builders ranked by best repo momentum")}
                      className="list-fade mt-6 border-t border-border md:hidden"
                    >
                      {shown.map((a) => (
                        <BuilderRow key={a.owner} author={a} rank={a.rank} />
                      ))}
                    </ol>
                  ) : null}

                  {/* Cards view, every screen: builder cards (only drawn when picked) */}
                  {cards ? (
                    <ol
                      aria-label={tr("Builders ranked by best repo momentum")}
                      className="list-fade mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                    >
                      {shown.map((a) => (
                        <BuilderCard key={a.owner} author={a} rank={a.rank} yardstick={yardstick} />
                      ))}
                    </ol>
                  ) : null}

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
                        {shown.map((a) => (
                          <tr key={a.owner} className={T.row}>
                            <td className={`${T.td} font-mono tabular-nums text-muted-foreground`}>
                              {a.rank}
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
                                    className="avatar size-5 shrink-0"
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
                            <td className={T.tdNum}>
                              <Count n={a.stars} />
                            </td>
                            <td className={`${T.td} num text-right`}>{fixed1(a.momentum)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pager
                    page={page}
                    pages={pages}
                    onPage={goPage}
                    label={tr("Builders list pages")}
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

import { AdultListGate } from "@/components/adult-gate";
import { Count } from "@/components/count";
import { previewText } from "@/lib/feeds";
import { RouteError } from "@/components/route-states";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { ArrowUpRight, LayoutGrid, List, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { bool, int, oneOf, searchRules, str } from "@/lib/search-params";

import { BuilderCard, BuilderRow } from "@/components/builder-card";

import { FollowButton } from "@/components/follow-button";
import { FollowersBoard } from "@/components/followers-board";
import { OwnerMatches } from "@/components/owner-matches";
import { Breadcrumbs, DocsLink, PageHeader, Panel, rank2, StateBox, T } from "@/components/kit";
import { PageTabs } from "@/components/page-tabs";
import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";
import { SectorChip } from "@/components/repo-bits";
import { RISING_PAGE, RISING_RATIO } from "@/lib/builders";
import type { getBuilders, getMoves } from "@/lib/builders.functions";
import type { getAuthorsPage } from "@/lib/radar.functions";
import { ownerQuery } from "@/lib/owner-search";
import {
  authorsQuery,
  buildersQuery,
  followersQuery,
  movesQuery,
  ownerSearchQuery,
  risingHistoryQuery,
} from "@/lib/radar.queries";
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
      "Builders whose newest repo gained stars this week much faster than their older tracked repos usually do.",
    intro: msg(
      "Builders whose newest repo gained stars this week much faster than their older tracked repos usually do. It spots a fast week, not who is biggest.",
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
const NO_BUILDERS: BuildersData = { rising: [] };
type MovesData = Awaited<ReturnType<typeof getMoves>>;
const NO_MOVES: MovesData = { rows: [], total: 0, page: 1, pages: 1, first: null };
const NO_HISTORY = { days: [] as string[], day: null, rows: [] };

/** One decimal for display; the page-language formatter adds the grouping (2,632.2) and drops ".0". */
const round1 = (n: number) => Math.round(n * 10) / 10;

const reduceMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const Route = createFileRoute("/authors")({
  validateSearch: searchRules({
    tab: str(),
    view: oneOf(["list", "cards"]),
    page: int({ min: 1 }),
    /** True lists the ranking lowest momentum first, or Builder moves oldest first. Order only. */
    asc: bool(),
    /** A past UTC day of Rising history; none shows today's live list. */
    day: str({ re: /^\d{4}-\d{2}-\d{2}$/ }),
    /** True brings back builders whose repos are all adult content; hidden by default. */
    adult: bool(),
  }),
  loaderDeps: ({ search }) => ({
    tab: tabOf(search.tab),
    adult: search.adult ?? false,
    page: search.page ?? 1,
    asc: search.asc ?? false,
    day: search.day ?? null,
  }),
  loader: async ({ context, deps }) => {
    // Each tab reads only what it shows, so the Ranked page no longer waits on the Rising,
    // Builder moves and Followers reads.
    const q = context.queryClient;
    const [authors, builders, follows, moves, history] = await Promise.all([
      deps.tab === "ranked"
        ? q.ensureQueryData(authorsQuery(deps.adult, deps.page, deps.asc))
        : null,
      deps.tab === "rising" ? q.ensureQueryData(buildersQuery) : null,
      deps.tab === "followers"
        ? q.ensureQueryData(followersQuery).catch(() => {
            q.setQueryData(followersQuery.queryKey, []);
            return [];
          })
        : null,
      deps.tab === "moves" ? q.ensureQueryData(movesQuery(deps.page, deps.asc)) : null,
      deps.tab === "rising" ? q.ensureQueryData(risingHistoryQuery(deps.day)) : null,
    ]);
    return { authors, builders, follows, moves, history };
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
type RisingView = {
  owner: string;
  avatar_url?: string | null;
  name: string;
  ratio: number;
  rate: number;
  median: number;
  gain: number;
  days: number;
};

/** One rising builder: how many times their usual pace the newest repo ran this week. */
function RisingCard({ row: r }: { row: RisingView }) {
  const num = useNum();
  const tr = useT();
  return (
    <article className="card row-tap h-full">
      <span className="card-tab num" data-tone="signal">
        ×{num(round1(r.ratio))}
      </span>
      <div className="px-4 pt-3">
        <div className="min-w-0">
          <Link
            to="/author/$login"
            params={{ login: r.owner }}
            className="row-link flex min-w-0 items-start gap-2 hover:text-signal"
          >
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
            <span className="min-w-0 font-mono text-sm break-all">{r.owner}</span>
          </Link>
          <p className="mt-1.5 text-xs break-all text-muted-foreground">
            {tr("Newest: {name}", { name: r.name })}
          </p>
        </div>
      </div>
      <p className="num mt-3 px-4 text-sm break-words">
        {r.days >= 7
          ? tr("Stars in the last 7 days: {gain}", { gain: num(r.gain) })
          : tr("Stars since it was made this week: {gain}", { gain: num(r.gain) })}
      </p>
      <p className="num mt-1 px-4 text-xs break-words text-muted-foreground">
        {tr("{rate} stars/day vs {usual} usual", {
          rate: num(round1(r.rate)),
          usual: num(round1(r.median)),
        })}
      </p>
      <div className="card-foot mt-3 px-4 py-2.5">
        <span className="row-above">
          <FollowButton login={r.owner} />
        </span>
        <Link
          to="/repo/$owner/$name"
          params={{ owner: r.owner, name: r.name }}
          className="row-above btn-cut min-h-11 md:pointer-fine:min-h-9"
        >
          {tr("Open")} <ArrowUpRight className="size-3" aria-hidden="true" />
          <span className="sr-only">
            {" "}
            {r.owner}/{r.name}
          </span>
        </Link>
      </div>
    </article>
  );
}

type Move = Awaited<ReturnType<typeof getMoves>>["rows"][number];

/** One builder move: who started or joined which repo, and when Omnivarus saw it. */
function MoveCard({ move: m }: { move: Move }) {
  const num = useNum();
  const tr = useT();
  return (
    <article className="card h-full">
      <span className="card-tab num">
        {tr("seen")} {m.moved_at.slice(0, 10)}
      </span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-2.5 pb-2.5">
        <p className="min-w-0 flex-1 basis-64 text-sm break-words">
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
            <span className="text-muted-foreground">{m.repo.owner}/</span>
            <wbr />
            {m.repo.name}
          </Link>
        </p>
        <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
          <span className="label-mono text-muted-foreground">
            {m.followers !== null
              ? tr("{followers} GitHub followers", { followers: num(m.followers) })
              : null}
          </span>
          <Link
            to="/repo/$owner/$name"
            params={{ owner: m.repo.owner, name: m.repo.name }}
            tabIndex={-1}
            className="btn-cut min-h-11 md:pointer-fine:min-h-9"
          >
            {tr("Open")} <ArrowUpRight className="size-3" aria-hidden="true" />
            <span className="sr-only"> {m.repo.full_name}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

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
    <form role="search" className="mt-8" onSubmit={onSubmit}>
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
    enabled: tab === "rising",
  });
  const day = search.day ?? null;
  const { data: history = NO_HISTORY } = useQuery({
    ...risingHistoryQuery(day),
    initialData: () => loaded.history ?? undefined,
    enabled: tab === "rising",
  });
  const { data: moves = NO_MOVES, refetch: movesRefetch } = useQuery({
    ...movesQuery(search.page ?? 1, asc),
    initialData: () => loaded.moves ?? undefined,
    enabled: tab === "moves",
  });
  // A past day shows that day's saved list; a day not on file falls back to the live list.
  const risingRows: RisingView[] = day && history.day === day ? history.rows : builders.rising;
  const risingPages = Math.max(1, Math.ceil(risingRows.length / RISING_PAGE));
  const risingPage = Math.min(search.page ?? 1, risingPages);
  const risingShown = risingRows.slice((risingPage - 1) * RISING_PAGE, risingPage * RISING_PAGE);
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
          <div className="mt-10">
            {tab === "rising" ? (
              <Panel
                level={2}
                title={tr("Rising builders")}
                info="risingBuilder"
                note={tr(
                  "A builder is rising when their newest repo gained stars over the last 7 days at least {risingRatio}× faster than the middle of their older tracked repos.",
                  { risingRatio: RISING_RATIO },
                )}
              >
                <div className={cn(T.bar, "mb-4 flex-row flex-wrap items-center justify-between")}>
                  <label className="flex flex-wrap items-center gap-2">
                    <span className="label-mono text-muted-foreground">{tr("Day")}</span>
                    <select
                      value={day ?? ""}
                      onChange={(e) =>
                        void navigate({
                          search: (prev) => ({
                            ...prev,
                            day: e.target.value || undefined,
                            page: undefined,
                          }),
                          resetScroll: false,
                        })
                      }
                      className="field label-mono min-h-11 px-3 md:pointer-fine:min-h-9"
                      data-testid="rising-day"
                    >
                      <option value="">{tr("Today, live")}</option>
                      {history.days.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                  {history.days.length > 0 ? (
                    <span className="label-mono text-muted-foreground">
                      {tr("History from {day}. Each day keeps its first list.", {
                        day: history.days[history.days.length - 1]!,
                      })}
                    </span>
                  ) : null}
                </div>
                {risingRows.length === 0 ? (
                  <StateBox>
                    {day
                      ? tr("No builder was rising on {day}.", { day })
                      : tr("No builder's newest repo is outrunning their own history right now.")}
                  </StateBox>
                ) : (
                  <>
                    <ul
                      className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
                      data-testid="rising-cards"
                    >
                      {risingShown.map((r) => (
                        <li key={r.owner} className="min-w-0">
                          <RisingCard row={r} />
                        </li>
                      ))}
                    </ul>
                    <Pager
                      page={risingPage}
                      pages={risingPages}
                      onPage={goPage}
                      label={tr("Rising pages")}
                      className="mt-6"
                    />
                  </>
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
                {"failed" in moves ? (
                  <StateBox kind="error" onRetry={() => void movesRefetch()}>
                    {tr("Couldn't load builder moves.")}
                  </StateBox>
                ) : moves.total === 0 ? (
                  <StateBox kind="warming">
                    {tr(
                      "Warming up. Moves show here as Omnivarus reads each repo's recent commits, a few repos every hour.",
                    )}
                  </StateBox>
                ) : (
                  <>
                    <div
                      ref={listTop}
                      className={cn(
                        T.bar,
                        "mb-3 scroll-mt-[calc(var(--header-h)+1.375rem)] flex-row flex-wrap items-center justify-between",
                      )}
                    >
                      <span className="label-mono text-muted-foreground">
                        {tr("Moves on file: {n}, since {day}", {
                          n: num(moves.total),
                          day: (moves.first ?? "").slice(0, 10),
                        })}
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <OrderToggle
                          asc={asc}
                          labels={["Newest first", "Oldest first"]}
                          onChange={(up) =>
                            void navigate({
                              search: (prev) => ({
                                ...prev,
                                asc: up || undefined,
                                page: undefined,
                              }),
                              resetScroll: false,
                            })
                          }
                        />
                        <Pager
                          page={moves.page}
                          pages={moves.pages}
                          onPage={goPage}
                          label={tr("Builder moves pages, top")}
                          compact
                        />
                      </div>
                    </div>
                    <ul className="grid grid-cols-1 gap-2" data-testid="moves-cards">
                      {moves.rows.map((m) => (
                        <li key={`${m.login}/${m.repo.full_name}`} className="min-w-0">
                          <MoveCard move={m} />
                        </li>
                      ))}
                    </ul>
                    <Pager
                      page={moves.page}
                      pages={moves.pages}
                      onPage={goPage}
                      label={tr("Builder moves pages")}
                      className="mt-6"
                    />
                  </>
                )}
              </Panel>
            ) : null}
          </div>

          {tab === "ranked" ? (
            <>
              <div ref={listTop} className="mt-12 scroll-mt-[calc(var(--header-h)+1.375rem)]">
                <h2 className="label-mono text-muted-foreground">{tr("// Ranked by best repo")}</h2>
                <div className={cn(T.bar, "mt-4")}>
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
                            ? "is-on border-signal"
                            : "border-border/60 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Icon className="size-3.5" aria-hidden="true" /> {tr(label)}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="label-mono text-muted-foreground" aria-live="polite">
                    {num(total)} {tr("builders")}
                    {pages > 1 ? ` · ${num(offset + 1)}–${num(offset + shown.length)}` : ""}
                  </p>
                  <Pager
                    page={page}
                    pages={pages}
                    onPage={goPage}
                    label={tr("Builders pages, top")}
                    compact
                  />
                </div>
              </div>

              {total === 0 ? (
                <StateBox className="mt-10">{tr("No authors catalogued yet.")}</StateBox>
              ) : (
                <>
                  {page === 1 && (
                    <ol
                      className="mt-10 hidden grid-cols-3 gap-3 md:grid"
                      data-testid="builders-podium"
                    >
                      {podium.map((a, i) => (
                        <li key={a.owner} className="min-w-0">
                          <article className="card card-feature row-tap h-full">
                            <span
                              className="card-tab num"
                              data-tone={i === 0 ? "signal" : undefined}
                            >
                              #{String(i + 1).padStart(2, "0")}
                            </span>
                            <div className="flex min-w-0 items-start gap-3 px-5 pt-4">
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
                                  className="row-link display-sm block break-all hover:text-signal"
                                >
                                  {a.owner}
                                </Link>
                                <SectorChip sector={a.top_sector} />
                              </div>
                            </div>
                            <dl className="card-stats mt-5 px-5">
                              <div>
                                <dt className="label-mono text-muted-foreground">
                                  {tr("best repo momentum")}
                                </dt>
                                <dd className="num-display mt-1 text-3xl text-signal">
                                  {fixed1(a.momentum)}
                                </dd>
                              </div>
                              <div>
                                <dt className="label-mono text-muted-foreground">{tr("Repos")}</dt>
                                <dd className="num-display mt-1 text-3xl">{num(a.repos)}</dd>
                              </div>
                            </dl>
                            <div className="card-foot mt-5 px-5 py-3">
                              <Link
                                to="/repo/$owner/$name"
                                params={{ owner: a.owner, name: a.top_repo }}
                                className="row-above label-mono min-w-0 break-all text-muted-foreground hover:text-signal"
                              >
                                {tr("Loudest: {top_repo}", { top_repo: a.top_repo })}
                              </Link>
                              <span aria-hidden="true" className="btn-cut">
                                {tr("Open")} <ArrowUpRight className="size-3" />
                              </span>
                            </div>
                          </article>
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Phone in list view: compact rows */}
                  {!cards ? (
                    <ol
                      aria-label={tr("Builders ranked by best repo momentum")}
                      className="card list-fade mt-6 md:hidden"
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
                  <div className={cn("card mt-6 hidden overflow-x-auto", !cards && "md:block")}>
                    <table className={T.table}>
                      <caption className="sr-only">
                        {tr("Builders with their loudest repo, repo count, stars and momentum")}
                      </caption>
                      <thead className={T.head}>
                        <tr className={T.headRow}>
                          <th scope="col" className={`${T.th} w-14`}>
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
                          <tr key={a.owner} className={cn(T.row, "row-tap")}>
                            <td className={T.rank}>{rank2(a.rank)}</td>
                            <td className={`${T.td} max-w-[16rem]`}>
                              <Link
                                to="/author/$login"
                                params={{ login: a.owner }}
                                className="row-link flex min-w-0 items-center gap-2 hover:text-signal"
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
                                <span className="min-w-0 font-mono break-all">{a.owner}</span>
                              </Link>
                            </td>
                            <td className={`${T.td} max-w-[16rem]`}>
                              <Link
                                to="/repo/$owner/$name"
                                params={{ owner: a.owner, name: a.top_repo }}
                                className="row-above block break-words font-mono hover:text-signal"
                              >
                                <span className="text-muted-foreground">{a.owner}/</span>
                                <wbr />
                                {a.top_repo}
                              </Link>
                            </td>
                            <td className={T.tdNum}>{num(a.repos)}</td>
                            <td className={T.tdNum}>
                              <Count n={a.stars} />
                            </td>
                            <td className={T.tdNum}>
                              <span className="num-display text-lg">{fixed1(a.momentum)}</span>
                            </td>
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

import { AdultListGate, AdultTag } from "@/components/adult-gate";
import { Count } from "@/components/count";
import { previewText } from "@/lib/feeds";
import { RouteError } from "@/components/route-states";
import { CompareButton } from "@/components/compare-tray";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, stripSearchParams } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { z } from "zod";

import { Pager } from "@/components/pager";
import { clampPage } from "@/lib/pager";
import { ScreenerViews } from "@/components/screener-views";
import { OwnerMatches } from "@/components/owner-matches";
import { RepoPulse, usePublicCounts } from "@/components/repo-pulse";
import { DocsLink, InfoTip, PageHeader, StateBox, T } from "@/components/kit";
import {
  EarlyChip,
  RepoCard,
  RepoHover,
  sameAsSector,
  SectorChip,
  Momentum,
  SignalBadge,
  Spark,
  Velocity,
  WatchButton,
} from "@/components/repo-bits";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { listQuery, overviewQuery, voteActivityQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { parseRepoRef } from "@/lib/repo-ref";
import { classifySignal } from "@/lib/signals";
import { cn } from "@/lib/utils";
import { effectiveAsc, isVoteSort, voteSortReady } from "@/lib/sort-availability";

import { msg, useT, useTimeAgo, useNum } from "@/i18n";
/** Rows per layout in the server HTML; the rest appear once the page is running. */
const SSR_ROWS = 10;

const defaults = {
  q: "",
  sector: "",
  lang: "",
  sort: "momentum",
  asc: false,
  page: 1,
  flagged: false,
  adult: false,
  view: "list" as const,
};

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  sector: z.string().default("").catch(""),
  lang: z.string().default("").catch(""),
  sort: z.string().default("momentum").catch("momentum"),
  asc: z.boolean().default(false).catch(false),
  page: z.number().int().default(1).catch(1),
  /** True shows repos the malware guard flagged; they are hidden by default. */
  flagged: z.boolean().default(false).catch(false),
  /** True shows adult-content repos; they are hidden by default. */
  adult: z.boolean().default(false).catch(false),
  /** list = table on tablet and up; grid = cards on every screen. Display only, not sent to the server. */
  view: z.enum(["list", "grid"]).default("list").catch("list"),
});

export const Route = createFileRoute("/screener")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(defaults)] },
  loaderDeps: ({ search }) => ({
    q: search.q,
    sector: search.sector,
    lang: search.lang,
    sort: search.sort,
    asc: search.asc,
    page: search.page,
    flagged: search.flagged,
    adult: search.adult,
  }),
  loader: async ({ context, deps }) => {
    const [list, overview, votes] = await Promise.all([
      context.queryClient.ensureQueryData(listQuery(deps)),
      context.queryClient.ensureQueryData(overviewQuery),
      context.queryClient.ensureQueryData(voteActivityQuery),
    ]);
    // A page past the end (or below 1) goes to the nearest real page, as Movers does,
    // instead of showing "0 matches · page 400 of 1".
    // A page past the end comes back empty with no count, so page 1 (usually cached) gives the real total.
    const total =
      list.total === 0 && deps.page > 1
        ? (await context.queryClient.ensureQueryData(listQuery({ ...deps, page: 1 }))).total
        : list.total;
    const want = clampPage(deps.page, Math.ceil(total / list.size));
    if (want !== deps.page) {
      throw redirect({
        to: "/screener",
        search: { ...deps, page: want },
        replace: true,
        statusCode: 307,
      });
    }
    return { list, overview, votes };
  },
  head: () => ({
    meta: [
      { title: "Repository screener — Omnivarus" },
      {
        name: "description",
        content:
          "Filter and rank monitored GitHub repositories by momentum, star velocity, sector and language.",
      },
      { property: "og:title", content: previewText("Repository screener — Omnivarus") },
      {
        property: "og:description",
        content: previewText("Rank open-source repositories by measured momentum and velocity."),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Screener,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("The screener could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: () => null,
});

const COLUMNS = [
  { key: "stars", label: msg("Stars"), className: "" },
  { key: "forks", label: msg("Forks"), className: "hidden xl:table-cell" },
  { key: "v1h", label: "1H", className: "hidden lg:table-cell" },
  { key: "v24h", label: "24H", className: "" },
  { key: "v7d", label: "7D", className: "hidden lg:table-cell" },
  { key: "momentum", label: msg("Momentum"), className: "" },
] as const;

const SORT_LABELS: Record<string, string> = {
  momentum: msg("Momentum"),
  stars: msg("Stars"),
  v24h: msg("24h velocity"),
  v7d: msg("7d velocity"),
  v1h: msg("1h velocity"),
  forks: msg("Forks"),
  stars_per_day: msg("Stars per day"),
  repo_created_at: msg("Newest"),
  watched: msg("Most watched"),
};

/** Community sorts: 7-day visitor opinion totals. Display order only, never an input to any score. */
const COMMUNITY_SORT_LABELS: Record<string, string> = {
  sig_boost: msg("Most boosted"),
  sig_prod: msg("Most used in prod"),
  sig_docs: msg("Best docs"),
};

/** Which pulse count to mark for a sort (Most watched and the community sorts). */
const PULSE_HIGHLIGHT: Record<string, "watchers" | "boost" | "prod" | "docs"> = {
  watched: "watchers",
  sig_boost: "boost",
  sig_prod: "prod",
  sig_docs: "docs",
};

/** Sorts with no column of their own: the table adds one while they're picked. */
const EXTRA_SORT_COLUMN: Record<string, string> = {
  stars_per_day: msg("Stars/day"),
  repo_created_at: msg("Created"),
};

const SORTED_CELL = "bg-signal/5";

const ALL_SORT_LABELS: Record<string, string> = { ...SORT_LABELS, ...COMMUNITY_SORT_LABELS };

function Screener() {
  const num = useNum();
  const tr = useT();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const { view, ...query } = search;
  const { data } = useSuspenseQuery({ ...listQuery(query), initialData: loaded.list });
  const grid = view === "grid";
  const ago = useTimeAgo();
  const extraCol = EXTRA_SORT_COLUMN[search.sort];
  const { data: votes } = useSuspenseQuery({ ...voteActivityQuery, initialData: loaded.votes });
  /** A vote sort nobody has voted on yet would give the momentum order again: off, with the reason. */
  const sortOff = (key: string): string | null =>
    isVoteSort(key) && !voteSortReady(votes, key)
      ? key === "watched"
        ? tr("No watches yet")
        : tr("No votes yet")
      : null;
  const sortOption = (key: string, label: string) => {
    const off = sortOff(key);
    return (
      <option key={key} value={key} disabled={off !== null && search.sort !== key}>
        {off ? `${tr(label)} · ${off}` : tr(label)}
      </option>
    );
  };
  // Vote sorts run highest first only; lowest first would put every repo with no votes on top.
  const order = effectiveAsc(search.sort, !!search.asc);
  const ascLocked = isVoteSort(search.sort);
  // The sorted column is never hidden on narrower tables, and its cells get a light tint.
  const cell = (key: string, hidden: string) =>
    search.sort === key ? SORTED_CELL : colHidden(key, hidden);
  // An extra sort column (Stars/day, Created) would push the table past a 1280px laptop: drop 1H there.
  function colHidden(key: string, hidden: string) {
    return extraCol && key === "v1h" ? "hidden 2xl:table-cell" : hidden;
  }
  const { data: overviewData } = useSuspenseQuery({
    ...overviewQuery,
    initialData: loaded.overview,
  });
  // Watch and community signal totals for this page, read in the browser so they work signed out.
  const pulse = usePublicCounts(data.rows.map((r) => r.full_name));
  const pulseFor = (fullName: string) => (
    <RepoPulse
      fullName={fullName}
      counts={pulse.data?.[fullName.toLowerCase()]}
      loading={pulse.isPending}
      highlight={PULSE_HIGHLIGHT[search.sort]}
    />
  );
  const [drawer, setDrawer] = useState(false);
  // Phones get a bottom sheet with sort and the hide toggles too; tablets keep the side drawer.
  const phone = useIsMobile();
  // The server can't see the screen, so its HTML holds both layouts with the first rows only.
  // Once the browser knows the width, it keeps just the layout on screen, with every row.
  const [layout, setLayout] = useState<"both" | "cards" | "table">("both");
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 768px)");
    const pick = () => setLayout(grid || !mql.matches ? "cards" : "table");
    pick();
    mql.addEventListener("change", pick);
    return () => mql.removeEventListener("change", pick);
  }, [grid]);
  const shown = layout === "both" ? data.rows.slice(0, SSR_ROWS) : data.rows;
  const pages = Math.max(1, Math.ceil(data.total / data.size));
  // A pager press scrolls back to the top of the results once the new page has arrived.
  const resultsRef = useRef<HTMLDivElement>(null);
  const scrollOnPage = useRef(false);
  useEffect(() => {
    if (!scrollOnPage.current) return;
    scrollOnPage.current = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [data.page]);
  const goPage = (p: number) => {
    scrollOnPage.current = true;
    void navigate({ search: (prev) => ({ ...prev, page: p }), resetScroll: false });
  };
  const listKey = `${data.page}|${search.q}|${search.sector}|${search.lang}|${search.sort}|${search.asc}|${search.flagged}|${search.adult}`;
  const leader =
    !search.q &&
    !search.sector &&
    !search.lang &&
    search.sort === "momentum" &&
    !search.asc &&
    data.page === 1
      ? data.rows[0]
      : undefined;
  const languages = overviewData.overview.languages;
  const activeFilters = (search.sector ? 1 : 0) + (search.lang ? 1 : 0);
  const sheetChanged =
    activeFilters > 0 ||
    search.sort !== "momentum" ||
    !!search.asc ||
    !!search.flagged ||
    !!search.adult;

  const languageSelect = (id: string) => (
    <label htmlFor={id} className="block">
      <span className="label-mono mb-2 block text-muted-foreground lg:sr-only">
        {tr("Language")}
      </span>
      <select
        id={id}
        value={search.lang}
        onChange={(e) =>
          void navigate({ search: (prev) => ({ ...prev, lang: e.target.value, page: 1 }) })
        }
        className="field label-mono h-11 w-full px-3 text-foreground"
      >
        <option value="">{tr("All languages")}</option>
        {languages.map((l) => (
          <option key={l.language} value={l.language}>
            {l.language}
          </option>
        ))}
        {search.lang && !languages.some((l) => l.language === search.lang) ? (
          <option value={search.lang}>{search.lang}</option>
        ) : null}
      </select>
    </label>
  );

  const sectorLinks = (onPick?: () => void) =>
    ["", ...SECTOR_NAMES].map((s) => (
      <Link
        key={s || "all"}
        from="/screener"
        to="/screener"
        search={(prev) => ({ ...prev, sector: s, page: 1 })}
        onClick={onPick}
        className={cn(
          "label-mono border px-2.5 py-1.5 transition-colors",
          search.sector === s
            ? "is-on border-signal"
            : "border-border text-foreground/80 hover:border-signal hover:text-signal",
        )}
      >
        {s ? (
          <>
            {s}
            {/* "Go" alone reads as a vague link; screen readers hear "Go sector". */}
            <span className="sr-only"> {tr("sector")}</span>
          </>
        ) : (
          tr("All sectors")
        )}
      </Link>
    ));

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        label={tr("Every repo on the radar")}
        title={tr("GitHub Repository Screener")}
        intro={tr(
          "Search, filter and rank the whole catalogue by momentum, velocity, stars or age.",
        )}
      />

      {leader ? (
        <div className="card card-wide mt-8">
          <span className="flex h-6 items-start">
            {/* Magenta only when the leader really is a Breakout. */}
            <span
              className="card-tab"
              data-tone={classifySignal(leader) === "BREAKOUT" ? "hot" : "signal"}
            >
              {tr("Current signal leader")}
            </span>
          </span>
          <div className="grid grid-cols-1 gap-6 px-6 pt-4 pb-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <div className="min-w-0">
              <Link
                to="/repo/$owner/$name"
                params={{ owner: leader.owner, name: leader.name }}
                className="display-md block break-words hover:text-signal"
              >
                {leader.owner}/<wbr />
                {leader.name}
              </Link>
              <p dir="auto" className="mt-2 line-clamp-2 max-w-2xl text-sm text-muted-foreground">
                {leader.description}
              </p>
            </div>
            <div className="md:text-right">
              <p className="label-mono text-muted-foreground">{tr("Momentum")}</p>
              <p className="num-display text-5xl">
                <Momentum repo={leader} />
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <form
        className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] gap-3 lg:grid-cols-[minmax(0,1fr)_14rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const typed = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          // A pasted GitHub link searches as owner/name, which is how the catalogue stores it.
          const ref = parseRepoRef(typed);
          const q = ref ? `${ref.owner}/${ref.name}` : typed;
          void navigate({ search: (prev) => ({ ...prev, q, page: 1 }) });
        }}
      >
        <label className="field flex min-w-0 items-center gap-2 px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">{tr("Search repositories")}</span>
          <input
            key={search.q}
            name="q"
            defaultValue={search.q}
            placeholder={tr("Search name or description…")}
            className="h-11 min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden placeholder:text-muted-foreground"
          />
        </label>
        <div className="hidden lg:block">{languageSelect("lang-inline")}</div>
        <button
          type="submit"
          className="label-mono h-11 bg-signal px-5 font-bold text-primary-foreground"
        >
          {tr("Scan")}
        </button>
      </form>

      {/* Desktop: sector chips inline */}
      <div className="mt-4 hidden flex-wrap gap-1 lg:flex" role="group" aria-label={tr("Sector")}>
        {sectorLinks()}
      </div>

      {/* Phone and tablet: filters in a side drawer, sort as a menu */}
      <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[auto_minmax(0,1fr)] lg:hidden">
        <Sheet open={drawer} onOpenChange={setDrawer}>
          <SheetTrigger className="btn-ghost gap-2">
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {tr("Filters")}
            {activeFilters > 0 ? ` · ${activeFilters}` : ""}
          </SheetTrigger>
          <SheetContent
            side={phone ? "bottom" : "left"}
            className={cn(
              "flex flex-col gap-0 border-border bg-background p-0",
              phone ? "max-h-[85dvh]" : "w-[min(22rem,88vw)]",
            )}
          >
            {phone ? (
              <div aria-hidden="true" className="mx-auto mt-3 h-1 w-10 rounded-full bg-border" />
            ) : null}
            <SheetHeader className="px-5 pt-4 text-left">
              <SheetTitle className="font-display uppercase">{tr("Filters")}</SheetTitle>
              <SheetDescription className="sr-only">
                {tr("Sort and filter the screener. Results update as you pick.")}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
              {phone ? (
                <fieldset className="mt-5">
                  <legend className="label-mono mb-2 text-muted-foreground">{tr("Sort by")}</legend>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(SORT_LABELS).map(([key, label]) => {
                      const off = search.sort === key ? null : sortOff(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={search.sort === key}
                          disabled={off !== null}
                          onClick={() =>
                            void navigate({
                              search: (prev) => ({ ...prev, sort: key, asc: false, page: 1 }),
                            })
                          }
                          className={cn(
                            "label-mono min-h-10 border px-2.5 py-1.5 transition-colors",
                            search.sort === key
                              ? "is-on border-signal"
                              : off
                                ? "cursor-not-allowed border-border/60 text-muted-foreground"
                                : "border-border text-foreground/80 hover:border-signal hover:text-signal",
                          )}
                        >
                          {tr(label)}
                          {off ? <span className="block text-muted-foreground">{off}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                  <p className="label-mono mb-2 mt-4 text-muted-foreground">
                    {tr("Community signals")}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(COMMUNITY_SORT_LABELS).map(([key, label]) => {
                      const off = search.sort === key ? null : sortOff(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={search.sort === key}
                          disabled={off !== null}
                          onClick={() =>
                            void navigate({
                              search: (prev) => ({ ...prev, sort: key, asc: false, page: 1 }),
                            })
                          }
                          className={cn(
                            "label-mono min-h-10 border px-2.5 py-1.5 transition-colors",
                            search.sort === key
                              ? "is-on border-signal"
                              : off
                                ? "cursor-not-allowed border-border/60 text-muted-foreground"
                                : "border-border text-foreground/80 hover:border-signal hover:text-signal",
                          )}
                        >
                          {tr(label)}
                          {off ? <span className="block text-muted-foreground">{off}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 inline-flex" role="group" aria-label={tr("Order")}>
                    {([false, true] as const).map((asc) => (
                      <button
                        key={String(asc)}
                        type="button"
                        aria-pressed={order === asc}
                        disabled={ascLocked && asc}
                        onClick={() =>
                          void navigate({ search: (prev) => ({ ...prev, asc, page: 1 }) })
                        }
                        className={cn(
                          "label-mono inline-flex min-h-10 items-center gap-1.5 border px-3 transition-colors",
                          order === asc
                            ? "border-signal text-signal"
                            : ascLocked && asc
                              ? "cursor-not-allowed border-border/40 text-muted-foreground/60"
                              : "border-border/60 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {asc ? (
                          <ArrowUp className="size-4" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="size-4" aria-hidden="true" />
                        )}
                        {asc ? tr("Lowest first") : tr("Highest first")}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              <div className="mt-6">{languageSelect("lang-drawer")}</div>
              <p className="label-mono mb-2 mt-6 text-muted-foreground">{tr("Sector")}</p>
              <div className="flex flex-wrap gap-1" role="group" aria-label={tr("Sector")}>
                {sectorLinks(phone ? undefined : () => setDrawer(false))}
              </div>
              {phone ? (
                <div className="mt-6 grid gap-1">
                  <p className="label-mono text-muted-foreground">{tr("Hide")}</p>
                  <label className="label-mono inline-flex min-h-11 cursor-pointer items-center gap-2 text-foreground/85">
                    <input
                      type="checkbox"
                      checked={!search.flagged}
                      onChange={(e) =>
                        void navigate({
                          search: (prev) => ({ ...prev, flagged: !e.target.checked, page: 1 }),
                        })
                      }
                      className="size-5 accent-(--color-signal)"
                    />
                    {tr("Hide flagged repos")}
                  </label>
                  <label className="label-mono inline-flex min-h-11 cursor-pointer items-center gap-2 text-foreground/85">
                    <input
                      type="checkbox"
                      checked={!search.adult}
                      onChange={(e) =>
                        void navigate({
                          search: (prev) => ({ ...prev, adult: !e.target.checked, page: 1 }),
                        })
                      }
                      className="size-5 accent-(--color-signal)"
                    />
                    {tr("Hide adult content")}
                  </label>
                  <div className="flex flex-wrap gap-x-4">
                    <DocsLink to="malware-guard">{tr("What the guard doesn't check")}</DocsLink>
                    <DocsLink to="adult-content">{tr("How the adult filter works")}</DocsLink>
                  </div>
                </div>
              ) : null}
            </div>
            {phone ? (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-t border-border bg-background px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                <button
                  type="button"
                  disabled={!sheetChanged}
                  onClick={() =>
                    void navigate({
                      search: (prev) => ({
                        ...prev,
                        sector: "",
                        lang: "",
                        sort: "momentum",
                        asc: false,
                        flagged: false,
                        adult: false,
                        page: 1,
                      }),
                    })
                  }
                  className="btn-ghost disabled:opacity-40"
                >
                  {tr("Reset")}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawer(false)}
                  className="label-mono h-11 bg-signal px-5 font-bold text-primary-foreground"
                >
                  {tr("Show")} {num(data.total)} {data.total === 1 ? "repo" : "repos"}
                </button>
              </div>
            ) : null}
          </SheetContent>
        </Sheet>
        <label className="min-w-0 md:hidden">
          <span className="sr-only">{tr("Sort by")}</span>
          <select
            value={search.sort}
            onChange={(e) =>
              void navigate({
                search: (prev) => ({ ...prev, sort: e.target.value, asc: false, page: 1 }),
              })
            }
            className="field label-mono h-11 w-full truncate px-3 text-foreground"
          >
            {Object.entries(SORT_LABELS).map(([key, label]) => sortOption(key, label))}
            <optgroup label={tr("Community signals")}>
              {Object.entries(COMMUNITY_SORT_LABELS).map(([key, label]) => sortOption(key, label))}
            </optgroup>
          </select>
        </label>
        <button
          type="button"
          disabled={ascLocked}
          title={ascLocked ? tr("Vote sorts run highest first") : undefined}
          onClick={() =>
            void navigate({ search: (prev) => ({ ...prev, asc: !prev.asc, page: 1 }) })
          }
          aria-label={
            search.asc
              ? tr("Low: sorted lowest first. Switch to highest first")
              : tr("High: sorted highest first. Switch to lowest first")
          }
          className="btn-ghost gap-1.5 md:hidden"
        >
          {order ? (
            <ArrowUp className="size-4" aria-hidden="true" />
          ) : (
            <ArrowDown className="size-4" aria-hidden="true" />
          )}
          {order ? tr("Low") : tr("High")}
        </button>
        <div className="hidden min-w-0 flex-wrap gap-1 md:flex">
          {search.sector ? (
            <Link
              from="/screener"
              to="/screener"
              search={(prev) => ({ ...prev, sector: "", page: 1 })}
              className="btn-line btn-sm gap-1.5 px-2.5"
            >
              {search.sector} <X className="size-3" aria-label={tr("Remove sector filter")} />
            </Link>
          ) : null}
          {search.lang ? (
            <Link
              from="/screener"
              to="/screener"
              search={(prev) => ({ ...prev, lang: "", page: 1 })}
              className="btn-line btn-sm gap-1.5 px-2.5"
            >
              {search.lang} <X className="size-3" aria-label={tr("Remove language filter")} />
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="label-mono inline-flex min-h-11 cursor-pointer items-center gap-2 text-foreground/85">
          <input
            type="checkbox"
            checked={!search.flagged}
            onChange={(e) =>
              void navigate({
                search: (prev) => ({ ...prev, flagged: !e.target.checked, page: 1 }),
              })
            }
            className="size-5 accent-(--color-signal)"
          />
          {tr("Hide flagged repos")}
        </label>
        <DocsLink to="malware-guard">{tr("What the guard doesn't check")}</DocsLink>
        <label className="label-mono ml-3 inline-flex min-h-11 cursor-pointer items-center gap-2 text-foreground/85">
          <input
            type="checkbox"
            checked={!search.adult}
            onChange={(e) =>
              void navigate({ search: (prev) => ({ ...prev, adult: !e.target.checked, page: 1 }) })
            }
            className="size-5 accent-(--color-signal)"
          />
          {tr("Hide adult content")}
        </label>
        <DocsLink to="adult-content">{tr("How this filter works")}</DocsLink>
        <AdultListGate
          active={!!search.adult}
          onNo={() =>
            void navigate({ search: (prev) => ({ ...prev, adult: false, page: 1 }), replace: true })
          }
        />
      </div>
      <ScreenerViews
        filters={{
          q: search.q,
          sector: search.sector,
          lang: search.lang,
          sort: search.sort,
          asc: order,
          flagged: !!search.flagged,
          adult: !!search.adult,
        }}
        total={data.total}
        sortLabel={(k) => tr(ALL_SORT_LABELS[k] ?? msg("Momentum"))}
      />
      {search.q ? <OwnerMatches q={search.q} /> : null}
      <div
        ref={resultsRef}
        className="mt-2 flex scroll-mt-[calc(var(--header-h)+0.75rem)] flex-wrap items-center justify-between gap-3"
      >
        <p className="label-mono text-muted-foreground" aria-live="polite">
          {num(data.total)} {tr("matches · page {page} of {pages}", { page: data.page, pages })}
          {activeFilters > 0 ? (
            <span className="md:hidden">
              {" "}
              · {[search.sector, search.lang].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </p>
        <div className="hidden items-center gap-3 md:inline-flex">
          <label className="inline-flex items-center gap-2">
            <span className="label-mono text-muted-foreground">{tr("Sort")}</span>
            <select
              value={search.sort in ALL_SORT_LABELS ? search.sort : "momentum"}
              onChange={(e) =>
                void navigate({
                  search: (prev) => ({ ...prev, sort: e.target.value, asc: false, page: 1 }),
                })
              }
              className="field label-mono h-9 px-2 text-foreground"
            >
              {Object.entries(SORT_LABELS).map(([key, label]) => sortOption(key, label))}
              <optgroup label={tr("Community signals")}>
                {Object.entries(COMMUNITY_SORT_LABELS).map(([key, label]) =>
                  sortOption(key, label),
                )}
              </optgroup>
            </select>
          </label>
          <button
            type="button"
            disabled={ascLocked}
            title={ascLocked ? tr("Vote sorts run highest first") : undefined}
            onClick={() =>
              void navigate({ search: (prev) => ({ ...prev, asc: !prev.asc, page: 1 }) })
            }
            aria-label={
              search.asc
                ? tr("Lowest first. Switch to highest first")
                : tr("Highest first. Switch to lowest first")
            }
            className="btn-ghost btn-sm gap-1.5 text-muted-foreground"
          >
            {order ? (
              <ArrowUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3.5" aria-hidden="true" />
            )}
            {order ? tr("Lowest first") : tr("Highest first")}
          </button>
          <div role="group" aria-label={tr("Layout")} className="inline-flex items-center">
            {(
              [
                ["list", "List", List],
                ["grid", "Grid", LayoutGrid],
              ] as const
            ).map(([v, label, Icon]) => (
              <Link
                key={v}
                from="/screener"
                to="/screener"
                search={(prev) => ({ ...prev, view: v })}
                aria-current={view === v ? "true" : undefined}
                className={cn(
                  "label-mono inline-flex min-h-9 items-center gap-1.5 border px-3 transition-colors",
                  view === v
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
        page={data.page}
        pages={pages}
        onPage={goPage}
        label={tr("Pagination, top")}
        className="mt-3"
        compact
      />

      <OpenRepoRow q={search.q} rows={data.rows} />

      {data.rows.length === 0 ? (
        <StateBox className="mt-3">{tr("No repos match these filters.")}</StateBox>
      ) : (
        <div key={listKey}>
          {/* Phone always, and every screen in grid view: cards */}
          {layout !== "table" ? (
            <div
              className={cn(
                "list-fade mt-3 grid grid-cols-1 gap-3",
                grid ? "md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "md:hidden",
              )}
            >
              {shown.map((r, i) => (
                <RepoCard
                  key={r.id}
                  repo={r}
                  rank={(data.page - 1) * data.size + i + 1}
                  description={grid}
                  hideEstimates
                  sort={search.sort}
                  footer={pulseFor(r.full_name)}
                />
              ))}
            </div>
          ) : null}

          {/* Tablet and up in list view: table */}
          {layout !== "cards" ? (
            <div className={cn("card mt-3 hidden overflow-x-auto", !grid && "md:block")}>
              <table className={T.table}>
                <caption className="sr-only">
                  {tr("Repositories matching your filters; column headers sort the list")}
                </caption>
                <thead className={T.head}>
                  <tr className={T.headRow}>
                    <th scope="col" className={cn(T.th, "w-10")}>
                      #
                    </th>
                    <th scope="col" className={T.th}>
                      {tr("Repository")}
                    </th>
                    <th scope="col" className={T.th}>
                      <span className="inline-flex items-center gap-1">
                        {tr("Trend")} <InfoTip term="trend" />
                      </span>
                    </th>
                    {extraCol ? (
                      <th
                        scope="col"
                        aria-sort={order ? "ascending" : "descending"}
                        className="px-3 py-3 text-right"
                      >
                        <span className="label-mono inline-flex items-center gap-1 text-signal">
                          {tr(extraCol)}
                          {order ? (
                            <ArrowUp className="size-3" />
                          ) : (
                            <ArrowDown className="size-3" />
                          )}
                        </span>
                      </th>
                    ) : null}
                    {COLUMNS.map((c) => {
                      const active = search.sort === c.key;
                      return (
                        <th
                          key={c.key}
                          scope="col"
                          aria-sort={active ? (order ? "ascending" : "descending") : "none"}
                          className={cn(
                            "px-3 py-3 text-right",
                            !active && colHidden(c.key, c.className),
                          )}
                        >
                          <Link
                            from="/screener"
                            to="/screener"
                            search={(prev) => ({
                              ...prev,
                              sort: c.key,
                              asc: active ? !prev.asc : false,
                              page: 1,
                            })}
                            className={cn(
                              "label-mono inline-flex min-h-6 min-w-6 items-center justify-center gap-1 py-1",
                              active
                                ? "text-signal"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {tr(c.label)}
                            {active ? (
                              order ? (
                                <ArrowUp className="size-3" />
                              ) : (
                                <ArrowDown className="size-3" />
                              )
                            ) : null}
                          </Link>
                          {c.key === "momentum" ? (
                            <InfoTip term="momentum" className="ml-1" />
                          ) : c.key === "v24h" ? (
                            <InfoTip term="estimate" className="ml-1" />
                          ) : null}
                        </th>
                      );
                    })}
                    <th scope="col" className={cn(T.th, "hidden lg:table-cell")}>
                      <span className="inline-flex items-center gap-1">
                        {tr("Signal")} <InfoTip term="signal" />
                      </span>
                    </th>
                    <th scope="col" className={cn(T.th, "hidden xl:table-cell")}>
                      <span className="inline-flex items-center gap-1">
                        {tr("Community")} <InfoTip term="community" />
                      </span>
                    </th>
                    <th scope="col" className="px-3 py-3">
                      <span className="sr-only">{tr("Watch")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="list-fade">
                  {shown.map((r, i) => {
                    const hot = classifySignal(r) === "BREAKOUT";
                    return (
                      <tr key={r.id} className={cn(T.row, hot && "hot-row")}>
                        <td className={cn(T.td, "font-mono tabular-nums text-muted-foreground")}>
                          {String((data.page - 1) * data.size + i + 1).padStart(2, "0")}
                        </td>
                        <td
                          className={cn(
                            T.td,
                            "max-w-[13rem] py-4 lg:max-w-[18rem] xl:max-w-[15rem] 2xl:max-w-[30rem]",
                            extraCol && "xl:max-w-[14rem]",
                          )}
                        >
                          <RepoHover repo={r}>
                            <Link
                              to="/repo/$owner/$name"
                              params={{ owner: r.owner, name: r.name }}
                              className="group block min-w-0"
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
                                <span className="truncate font-mono text-[0.95rem] group-hover:text-signal">
                                  <span className="text-muted-foreground">{r.owner}/</span>
                                  {r.name}
                                </span>
                                {search.adult ? <AdultTag repo={r} /> : null}
                              </span>
                              <span className="mt-1 flex items-center gap-3">
                                <SectorChip sector={r.sector} />
                                {r.language && !sameAsSector(r.language, r.sector) ? (
                                  <span className="label-mono text-muted-foreground">
                                    {r.language}
                                  </span>
                                ) : null}
                                <EarlyChip repo={r} />
                              </span>
                              {r.description ? (
                                <span
                                  dir="auto"
                                  className="mt-1.5 hidden truncate text-xs text-muted-foreground xl:block"
                                >
                                  {r.description}
                                </span>
                              ) : null}
                            </Link>
                          </RepoHover>
                          {/* Up to 1279px signals stay under the name; wider screens give them their own column. */}
                          <div className="mt-2 xl:hidden">{pulseFor(r.full_name)}</div>
                        </td>
                        <td className={T.td}>
                          <Spark points={r.spark} hot={hot} />
                        </td>
                        {extraCol ? (
                          <td className={cn(T.tdNum, SORTED_CELL)}>
                            {search.sort === "stars_per_day" ? (
                              <Count n={Number(r.stars_per_day ?? 0)} />
                            ) : r.repo_created_at ? (
                              ago(r.repo_created_at, Date.now())
                            ) : (
                              "—"
                            )}
                          </td>
                        ) : null}
                        <td className={cn(T.tdNum, cell("stars", ""))}>
                          <Count n={r.stars} />
                        </td>
                        <td
                          className={cn(
                            T.tdNum,
                            "text-muted-foreground",
                            cell("forks", "hidden xl:table-cell"),
                          )}
                        >
                          <Count n={r.forks} />
                        </td>
                        <td className={cn(T.tdNum, cell("v1h", "hidden lg:table-cell"))}>
                          <Velocity value={r.v1h} measured={r.v1h_measured} estimate="hide" />
                        </td>
                        <td className={cn(T.tdNum, cell("v24h", ""))}>
                          <Velocity value={r.v24h} measured={r.v24h_measured} estimate="hide" />
                        </td>
                        <td className={cn(T.tdNum, cell("v7d", "hidden lg:table-cell"))}>
                          <Velocity value={r.v7d} measured={r.v7d_measured} estimate="hide" />
                        </td>
                        <td className={cn(T.td, "num text-right", cell("momentum", ""))}>
                          <Momentum repo={r} />
                        </td>
                        <td className={cn(T.td, "hidden lg:table-cell")}>
                          <SignalBadge repo={r} />
                        </td>
                        <td
                          className={cn(T.td, "hidden min-w-[10rem] max-w-[13rem] xl:table-cell")}
                        >
                          {pulseFor(r.full_name)}
                        </td>
                        <td className={cn(T.td, "text-right")}>
                          <span className="inline-flex gap-1.5">
                            <CompareButton fullName={r.full_name} />
                            <WatchButton fullName={r.full_name} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          "Windows Omnivarus has not measured yet read “warming” here instead of an estimate, so rows never repeat look-alike guesses. Sorting by such a window still orders by the lifetime-rate estimate until a measured value replaces it. A dashed trend line is still warming up.",
        )}
      </p>

      <p className="mt-2 text-xs text-muted-foreground">
        {tr(
          "“Watched by” counts signed-in members only; watchlists kept on a device are never counted, and nobody can see who watched or voted. Signal chips are 7-day totals of visitor opinions. Neither feeds Early Signal, Called it or any label.",
        )}{" "}
        <DocsLink to="community">{tr("How these counts work / what they leave out")}</DocsLink>
      </p>

      <Pager
        page={data.page}
        pages={pages}
        onPage={goPage}
        label={tr("Pagination")}
        className="mt-6"
      />
    </div>
  );
}

/**
 * A search that names one repo (owner/name or a GitHub link) that isn't in these results gets a row
 * to open its page. The page adds it for signed-in members when we don't track it yet, the same as
 * the home page search; a hidden or flagged repo opens with its warning.
 */
function OpenRepoRow({ q, rows }: { q: string; rows: readonly { full_name: string }[] }) {
  const tr = useT();
  const ref = parseRepoRef(q);
  if (!ref) return null;
  const full = `${ref.owner}/${ref.name}`.toLowerCase();
  if (rows.some((r) => r.full_name.toLowerCase() === full)) return null;
  return (
    <div className="card mt-3 flex-row flex-wrap items-center justify-between gap-3 p-4">
      <p className="min-w-0 text-sm">
        <span className="font-mono font-bold">
          {ref.owner}/{ref.name}
        </span>{" "}
        <span className="text-muted-foreground">
          {tr(
            "isn't in these results. Open its page: if we don't track it yet, signed-in members can add it there.",
          )}
        </span>
      </p>
      <Link
        to="/repo/$owner/$name"
        params={{ owner: ref.owner, name: ref.name }}
        className="label-mono shrink-0 bg-signal px-4 py-2 font-bold text-primary-foreground"
      >
        {tr("Open and add")}
      </Link>
    </div>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { z } from "zod";

import { SectionLabel, SectorChip, SignalBadge, Velocity, WatchButton } from "@/components/repo-bits";
import { listQuery, overviewQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

const defaults = { q: "", sector: "", lang: "", sort: "momentum", asc: false, page: 1 };

const searchSchema = z.object({
  q: z.string().default("").catch(""),
  sector: z.string().default("").catch(""),
  lang: z.string().default("").catch(""),
  sort: z.string().default("momentum").catch("momentum"),
  asc: z.boolean().default(false).catch(false),
  page: z.number().int().default(1).catch(1),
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
  }),
  loader: async ({ context, deps }) => {
    const [list, overview] = await Promise.all([
      context.queryClient.ensureQueryData(listQuery(deps)),
      context.queryClient.ensureQueryData(overviewQuery),
    ]);
    return { list, overview };
  },
  head: () => ({
    meta: [
      { title: "Repository screener — FirstBlip" },
      {
        name: "description",
        content: "Filter and rank monitored GitHub repositories by momentum, star velocity, sector and language.",
      },
      { property: "og:title", content: "Repository screener — FirstBlip" },
      { property: "og:description", content: "Rank open-source repositories by measured momentum and velocity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Screener,
  errorComponent: () => (
    <p className="label-mono mx-auto max-w-7xl px-6 py-24 text-warn">The screener could not load. Try again shortly.</p>
  ),
  notFoundComponent: () => null,
});

const COLUMNS = [
  { key: "stars", label: "Stars", className: "" },
  { key: "forks", label: "Forks", className: "hidden lg:table-cell" },
  { key: "v1h", label: "1H", className: "hidden md:table-cell" },
  { key: "v24h", label: "24H", className: "" },
  { key: "v7d", label: "7D", className: "hidden md:table-cell" },
  { key: "momentum", label: "Momentum", className: "" },
] as const;

function Screener() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const { data } = useSuspenseQuery({ ...listQuery(search), initialData: loaded.list });
  const { data: overviewData } = useSuspenseQuery({ ...overviewQuery, initialData: loaded.overview });
  const pages = Math.max(1, Math.ceil(data.total / data.size));
  const leader = !search.q && !search.sector && !search.lang && search.sort === "momentum" && !search.asc && data.page === 1
    ? data.rows[0]
    : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <SectionLabel>Open-source market overview</SectionLabel>
      <h1 className="mt-2 font-display text-4xl font-black uppercase sm:text-6xl">Screener</h1>

      {leader ? (
        <div className="mt-8 grid grid-cols-1 gap-6 border border-hot bg-surface p-6 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <p className="label-mono text-hot">Current signal leader</p>
            <Link
              to="/repo/$owner/$name"
              params={{ owner: leader.owner, name: leader.name }}
              className="mt-2 block truncate font-display text-2xl font-bold hover:text-signal sm:text-3xl"
            >
              {leader.full_name}
            </Link>
            <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-muted-foreground">{leader.description}</p>
          </div>
          <div className="md:text-right">
            <p className="label-mono text-muted-foreground">Momentum</p>
            <p className="font-display text-5xl font-black tabular-nums text-hot">{leader.momentum.toFixed(1)}</p>
          </div>
        </div>
      ) : null}

      <form
        className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          void navigate({ search: (prev) => ({ ...prev, q, page: 1 }) });
        }}
      >
        <label className="flex items-center gap-2 border border-border bg-background px-3 focus-within:border-signal">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Search repositories</span>
          <input
            key={search.q}
            name="q"
            defaultValue={search.q}
            placeholder="Search name or description…"
            className="h-11 min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden placeholder:text-muted-foreground"
          />
        </label>
        <label>
          <span className="sr-only">Language</span>
          <select
            value={search.lang}
            onChange={(e) => void navigate({ search: (prev) => ({ ...prev, lang: e.target.value, page: 1 }) })}
            className="label-mono h-11 w-full border border-border bg-background px-3 text-foreground"
          >
            <option value="">All languages</option>
            {overviewData.overview.languages.map((l) => (
              <option key={l.language} value={l.language}>{l.language}</option>
            ))}
            {search.lang && !overviewData.overview.languages.some((l) => l.language === search.lang) ? (
              <option value={search.lang}>{search.lang}</option>
            ) : null}
          </select>
        </label>
        <button type="submit" className="label-mono h-11 bg-signal px-5 font-bold text-primary-foreground">Scan</button>
      </form>

      <div className="mt-4 flex flex-wrap gap-1" role="group" aria-label="Sector">
        {["", ...SECTOR_NAMES].map((s) => (
          <Link
            key={s || "all"}
            from="/screener"
            to="/screener"
            search={(prev) => ({ ...prev, sector: s, page: 1 })}
            className={cn(
              "label-mono border px-2.5 py-1.5 transition-colors",
              search.sector === s ? "border-signal bg-signal text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {s || "All sectors"}
          </Link>
        ))}
      </div>

      <p className="label-mono mt-6 text-muted-foreground" aria-live="polite">
        {data.total.toLocaleString("en-US")} matches · page {data.page} of {pages}
      </p>

      <div className="relative mt-3 overflow-x-auto border border-border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-surface">
            <tr className="border-b border-border">
              <th scope="col" className="label-mono w-10 px-3 py-3 text-left text-muted-foreground">#</th>
              <th scope="col" className="label-mono px-3 py-3 text-left text-muted-foreground">Repository</th>
              {COLUMNS.map((c) => {
                const active = search.sort === c.key;
                return (
                  <th key={c.key} scope="col" aria-sort={active ? (search.asc ? "ascending" : "descending") : "none"} className={cn("px-3 py-3 text-right", c.className)}>
                    <Link
                      from="/screener"
                      to="/screener"
                      search={(prev) => ({ ...prev, sort: c.key, asc: active ? !prev.asc : false, page: 1 })}
                      className={cn("label-mono inline-flex items-center gap-1", active ? "text-signal" : "text-muted-foreground hover:text-foreground")}
                    >
                      {c.label}
                      {active ? search.asc ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : null}
                    </Link>
                  </th>
                );
              })}
              <th scope="col" className="label-mono hidden px-3 py-3 text-left text-muted-foreground sm:table-cell">Signal</th>
              <th scope="col" className="px-3 py-3"><span className="sr-only">Watch</span></th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r, i) => (
              <tr key={r.id} className="border-b border-border last:border-b-0 hover:bg-accent/50">
                <td className="px-3 py-3 font-mono text-muted-foreground tabular-nums">{(data.page - 1) * data.size + i + 1}</td>
                <td className="max-w-[18rem] px-3 py-3">
                  <Link to="/repo/$owner/$name" params={{ owner: r.owner, name: r.name }} className="group block min-w-0">
                    <span className="flex min-w-0 items-center gap-2">
                      {r.avatar_url ? <img src={`${r.avatar_url}&s=48`} alt="" width={20} height={20} loading="lazy" className="size-5 shrink-0" /> : null}
                      <span className="truncate font-mono group-hover:text-signal">
                        <span className="text-muted-foreground">{r.owner}/</span>{r.name}
                      </span>
                    </span>
                    <span className="mt-1 flex items-center gap-3">
                      <SectorChip sector={r.sector} />
                      {r.language ? <span className="label-mono hidden text-muted-foreground sm:inline">{r.language}</span> : null}
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{formatCompact(r.stars)}</td>
                <td className="hidden px-3 py-3 text-right font-mono tabular-nums text-muted-foreground lg:table-cell">{formatCompact(r.forks)}</td>
                <td className="hidden px-3 py-3 text-right md:table-cell"><Velocity value={r.v1h} measured={r.v1h_measured} /></td>
                <td className="px-3 py-3 text-right"><Velocity value={r.v24h} measured={r.v24h_measured} /></td>
                <td className="hidden px-3 py-3 text-right md:table-cell"><Velocity value={r.v7d} measured={r.v7d_measured} /></td>
                <td className="px-3 py-3 text-right font-display font-bold tabular-nums">{r.momentum.toFixed(1)}</td>
                <td className="hidden px-3 py-3 sm:table-cell"><SignalBadge repo={r} /></td>
                <td className="px-3 py-3 text-right"><WatchButton fullName={r.full_name} /></td>
              </tr>
            ))}
            {data.rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="label-mono px-3 py-12 text-center text-muted-foreground">
                  No contacts match these filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">≈ marks an estimate from the lifetime star rate, shown until a stored snapshot is old enough to measure that window.</p>

      <nav aria-label="Pagination" className="mt-6 flex items-center justify-between">
        <Link
          from="/screener"
          to="/screener"
          search={(prev) => ({ ...prev, page: Math.max(1, data.page - 1) })}
          disabled={data.page <= 1}
          className={cn("label-mono border border-border px-4 py-2", data.page <= 1 ? "pointer-events-none opacity-40" : "hover:border-signal hover:text-signal")}
        >
          ← Previous
        </Link>
        <Link
          from="/screener"
          to="/screener"
          search={(prev) => ({ ...prev, page: Math.min(pages, data.page + 1) })}
          disabled={data.page >= pages}
          className={cn("label-mono border border-border px-4 py-2", data.page >= pages ? "pointer-events-none opacity-40" : "hover:border-signal hover:text-signal")}
        >
          Next →
        </Link>
      </nav>
    </div>
  );
}

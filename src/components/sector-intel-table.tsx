// Sector Intelligence table: sort, search, filter, open a row, pick sectors to compare, and
// download exactly the rows on screen. Everything is worked out once from one cached read.
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ChevronDown, Download, Minus } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

import { StateBox, T } from "@/components/kit";
import { NewTag } from "@/components/new-tag";
import { SectorRing } from "@/components/sector-icon";
import { hueStyle } from "@/components/repo-bits";
import { useNum, useT } from "@/i18n";
import { LEVEL_LABEL, sectorCoverage } from "@/lib/sector-coverage";
import {
  INTEL_FILTERS,
  INTEL_SORTS,
  MAX_COMPARE,
  WINDOWS,
  filterIntel,
  intelCsv,
  pct,
  rankOf,
  sortIntel,
  type IntelFilter,
  type IntelSort,
  type SectorIntel,
  type WindowId,
  type WindowStat,
} from "@/lib/sector-intel";
import { cn } from "@/lib/utils";

const FILTER_LABELS: Record<IntelFilter, string> = {
  breakout: "Has a Breakout",
  cooling: "Has a Cooling repo",
  launches: "Launched in 30 days",
  measured: "24h measured",
};

const SORT_LABELS: Record<IntelSort, string> = {
  median: "Median momentum",
  count: "Repos",
  move: "24h move",
  gained: "Stars in 24h",
  breakout: "Breakouts",
  launches: "Launched 30d",
  name: "Sector",
};

/** A window's median growth with an arrow that also reads out, or why there's no figure. */
export function Movement({ w, window }: { w: WindowStat; window: WindowId }) {
  const tr = useT();
  const num = useNum();
  if (w.median === null)
    return (
      <span
        className="label-mono text-muted-foreground"
        title={
          w.state === "insufficient"
            ? tr("Only {n} repos have a measured {window} reading, fewer than 3", {
                n: num(w.measured),
                window,
              })
            : tr("No repo here has a measured {window} reading yet", { window })
        }
      >
        {w.state === "insufficient" ? tr("Too few") : tr("Not yet")}
      </span>
    );
  const dir = w.median > 0.05 ? "up" : w.median < -0.05 ? "down" : "flat";
  const Icon = dir === "up" ? ArrowUp : dir === "down" ? ArrowDown : Minus;
  return (
    <span
      className={cn(
        "num inline-flex items-center justify-end gap-1",
        dir === "up" ? "text-signal" : dir === "down" ? "text-ice" : "text-muted-foreground",
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">
        {dir === "up" ? tr("Up") : dir === "down" ? tr("Down") : tr("Flat")}
      </span>
      {pct(w.median)}
    </span>
  );
}

function SignalMix({ s }: { s: SectorIntel }) {
  const tr = useT();
  const num = useNum();
  // Plain words, not letter codes: each badge with its count, coloured like its part of the bar.
  const parts = [
    { k: "BREAKOUT", n: s.signals.BREAKOUT, c: "bg-hot", label: tr("Breakout") },
    { k: "CLIMBING", n: s.signals.CLIMBING, c: "bg-signal", label: tr("Climbing") },
    { k: "STEADY", n: s.signals.STEADY, c: "bg-muted-foreground/40", label: tr("Steady") },
    { k: "COOLING", n: s.signals.COOLING, c: "bg-ice", label: tr("Cooling") },
  ] as const;
  return (
    <span className="flex min-w-[10.5rem] flex-col gap-1.5">
      <span className="flex h-1.5 w-full overflow-hidden bg-border" aria-hidden="true">
        {parts.map((p) =>
          p.n > 0 ? (
            <span key={p.k} className={p.c} style={{ width: `${(p.n / s.count) * 100}%` }} />
          ) : null,
        )}
      </span>
      <span className="grid grid-cols-[auto_auto] justify-start gap-x-3 gap-y-0.5 text-xs">
        {parts.map((p) => (
          <span
            key={p.k}
            className={cn(
              "inline-flex min-w-0 items-center gap-1.5",
              p.n > 0 ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <span className={cn("size-2 shrink-0", p.c)} aria-hidden="true" />
            <span className="num">{num(p.n)}</span>
            <span className="whitespace-nowrap">{p.label}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

function downloadCsv(rows: SectorIntel[], readAt: string) {
  const blob = new Blob([intelCsv(rows, readAt)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `omnivarus-sectors-${readAt.slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type IntelSearch = {
  sort?: IntelSort | undefined;
  asc?: boolean | undefined;
  q?: string | undefined;
  has?: IntelFilter | undefined;
  sel?: string[] | undefined;
};

export function SectorIntelTable({
  data,
  readAt,
  search,
}: {
  data: SectorIntel[];
  readAt: string;
  search: IntelSearch;
}) {
  const tr = useT();
  const num = useNum();
  const navigate = useNavigate({ from: "/sectors" });
  const [open, setOpen] = useState<string | null>(null);
  const sort = search.sort ?? "median";
  const asc = !!search.asc;
  const sel = useMemo(() => search.sel ?? [], [search.sel]);
  const ranks = useMemo(() => rankOf(data), [data]);
  const rows = useMemo(
    () => sortIntel(filterIntel(data, search.q, search.has), sort, asc),
    [data, search.q, search.has, sort, asc],
  );
  const picked = useMemo(
    () => sel.map((n) => data.find((s) => s.sector === n)).filter((s): s is SectorIntel => !!s),
    [data, sel],
  );

  const setSearch = (patch: Partial<IntelSearch>) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  const toggle = (name: string) => {
    const next = sel.includes(name) ? sel.filter((s) => s !== name) : [...sel, name];
    if (next.length > MAX_COMPARE) return;
    setSearch({ sel: next.length ? next : undefined });
  };

  const head = (id: IntelSort, label: string, right = true) => {
    const on = sort === id;
    const up = on && asc;
    return (
      <th
        scope="col"
        aria-sort={on ? ((id === "name") !== up ? "ascending" : "descending") : "none"}
        className={cn("px-3 py-2 font-normal", right && "text-right")}
      >
        <button
          type="button"
          onClick={() =>
            setSearch({
              sort: id === "median" ? undefined : id,
              asc: on && !asc ? true : undefined,
            })
          }
          className={cn(
            "label-mono inline-flex min-h-9 items-center gap-1 hover:text-signal",
            on ? "text-signal" : "text-muted-foreground",
          )}
        >
          {label}
          {on ? (
            (id === "name") !== up ? (
              <ArrowUp className="size-3" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3" aria-hidden="true" />
            )
          ) : null}
        </button>
      </th>
    );
  };

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">
          <span className="label-mono text-muted-foreground">{tr("Find a sector")}</span>
          <input
            type="search"
            defaultValue={search.q ?? ""}
            onChange={(e) => setSearch({ q: e.target.value.slice(0, 60) || undefined })}
            className="field min-h-10 w-56 max-w-full"
            placeholder={tr("Rust, AI, DevOps…")}
          />
        </label>
        <div role="group" aria-label={tr("Show only")} className="flex flex-wrap gap-1.5">
          {INTEL_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={search.has === f}
              onClick={() => setSearch({ has: search.has === f ? undefined : f })}
              className={cn("chip min-h-9", search.has === f && "border-signal text-signal")}
            >
              {tr(FILTER_LABELS[f])}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => downloadCsv(rows, readAt)}
          disabled={rows.length === 0}
          className="btn-line ml-auto inline-flex min-h-10 items-center gap-2"
        >
          <Download className="size-4" aria-hidden="true" />
          {tr("Download CSV ({n} rows)", { n: num(rows.length) })}
        </button>
      </div>

      {picked.length > 0 ? <ComparePanel picked={picked} onRemove={toggle} /> : null}

      {rows.length === 0 ? (
        <StateBox kind="empty">{tr("No sector matches. Clear the search or the filter.")}</StateBox>
      ) : (
        <>
          <div className="grid gap-1 lg:hidden">
            <span id="intel-sort-label" className="label-mono text-muted-foreground">
              {tr("Sort by")}
            </span>
            <div className="flex gap-2">
              <select
                aria-labelledby="intel-sort-label"
                value={sort}
                onChange={(e) => {
                  const id = e.target.value as IntelSort;
                  setSearch({ sort: id === "median" ? undefined : id, asc: undefined });
                }}
                className="field min-h-10 min-w-0 flex-1 sm:w-72 sm:flex-none"
              >
                {INTEL_SORTS.map((id) => (
                  <option key={id} value={id}>
                    {tr(SORT_LABELS[id])}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSearch({ asc: asc ? undefined : true })}
                aria-label={
                  asc
                    ? tr("Low: sorted lowest first. Switch to highest first")
                    : tr("High: sorted highest first. Switch to lowest first")
                }
                className="btn-ghost min-h-10 shrink-0 gap-1.5"
              >
                {asc ? (
                  <ArrowUp className="size-4" aria-hidden="true" />
                ) : (
                  <ArrowDown className="size-4" aria-hidden="true" />
                )}
                {asc ? tr("Low") : tr("High")}
              </button>
            </div>
          </div>
          <ul
            aria-label={tr("Sectors")}
            className="grid items-start gap-2 md:grid-cols-2 lg:hidden"
          >
            {rows.map((s) => {
              const isOpen = open === s.sector;
              const checked = sel.includes(s.sector);
              const full = !checked && sel.length >= MAX_COMPARE;
              const cov = sectorCoverage(s.sector);
              const detailId = `intel-card-${s.sector.replace(/\W+/g, "-")}`;
              return (
                <li
                  key={s.sector}
                  style={hueStyle(s.sector)}
                  className="card grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 px-3 pb-3"
                >
                  <span className="-mx-3 flex items-start justify-between gap-2">
                    <span
                      className="card-tab"
                      data-tone={ranks.get(s.sector) === 1 ? "signal" : undefined}
                    >
                      #{ranks.get(s.sector)}
                    </span>
                    {cov ? (
                      <span className="label-mono mt-1 mr-5 text-muted-foreground">
                        {tr(LEVEL_LABEL[cov.level])}
                      </span>
                    ) : null}
                  </span>
                  <div className="flex items-center gap-1">
                    {/* The tick is 20px; its label is the 44px tap area around it. */}
                    <label className="-ml-3 grid size-11 shrink-0 cursor-pointer place-items-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={full}
                        onChange={() => toggle(s.sector)}
                        aria-label={tr("Compare {sector}", { sector: s.sector })}
                        title={full ? tr("Up to 4 sectors at once") : undefined}
                        className="size-5 accent-(--color-signal)"
                      />
                    </label>
                    <SectorRing sector={s.sector} className="mr-2" />
                    <div className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <Link
                          to="/sector/$name"
                          params={{ name: s.sector }}
                          className="hue-text inline-flex min-h-9 min-w-0 items-center font-sans text-sm font-bold uppercase hover:underline"
                        >
                          <span className="truncate">{s.sector}</span>
                          {/* Spoken and read by search engines: a bare "Go" reads as "go here". */}
                          <span className="sr-only"> {tr("sector")}</span>
                        </Link>
                        <NewTag sector={s.sector} className="text-signal" />
                      </span>
                    </div>
                  </div>
                  {/* The three figures people sort by, and the whole row opens the rest. */}
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={detailId}
                    onClick={() => setOpen(isOpen ? null : s.sector)}
                    className="-mx-1 grid min-h-11 gap-2 border-t border-border/60 px-1 pt-3 pb-1 text-left hover:bg-accent"
                  >
                    <span className="sr-only">
                      {tr("Details for {sector}", { sector: s.sector })}
                    </span>
                    <span className="card-stats items-end">
                      <span className="grid min-w-0">
                        <span className="label-mono text-muted-foreground">
                          <span className="sr-only">{tr("Median momentum")}</span>
                          <span aria-hidden="true">{tr("Momentum")}</span>
                        </span>
                        <span className="num">
                          {s.medianState === "estimated" ? "≈" : ""}
                          {s.median.toFixed(1)}
                        </span>
                      </span>
                      <span className="grid min-w-0 [&>span:last-child]:justify-start">
                        <span className="label-mono text-muted-foreground">{tr("24h move")}</span>
                        <Movement w={s.windows["24h"]} window="24h" />
                      </span>
                      <span className="grid min-w-0">
                        <span className="label-mono text-muted-foreground">{tr("24h stars")}</span>
                        <span className="num">
                          {s.windows["24h"].measured > 0 ? (
                            `+${num(s.gained24h)}`
                          ) : (
                            <span className="label-mono text-muted-foreground">
                              {tr("Not yet")}
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                    {/* A visible hint that the card opens: the arrow alone was easy to miss. */}
                    <span
                      className="label-mono flex items-center justify-end gap-1 text-muted-foreground"
                      aria-hidden="true"
                    >
                      {isOpen ? tr("Hide details") : tr("Show details")}
                      <ChevronDown
                        className={cn(
                          "size-4 transition-transform motion-reduce:transition-none",
                          isOpen && "rotate-180",
                        )}
                      />
                    </span>
                  </button>
                  {isOpen ? (
                    <div id={detailId} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
                      <dl className="grid grid-cols-3 gap-x-3 gap-y-2">
                        <div>
                          <dt className="label-mono text-muted-foreground">{tr("Repos")}</dt>
                          <dd className="num">{num(s.count)}</dd>
                        </div>
                        <div>
                          <dt className="label-mono text-muted-foreground">{tr("24h measured")}</dt>
                          <dd className="num">{num(s.windows["24h"].measured)}</dd>
                        </div>
                        <div>
                          <dt className="label-mono text-muted-foreground">{tr("Launched 30d")}</dt>
                          <dd className="num">{num(s.launches30d)}</dd>
                        </div>
                        <div className="col-span-3">
                          <dt className="label-mono mb-1 text-muted-foreground">{tr("Signals")}</dt>
                          <dd>
                            <SignalMix s={s} />
                          </dd>
                        </div>
                      </dl>
                      <RowDetail s={s} stacked />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {/* No sideways scroll box here: it would stop the header row sticking to the page. */}
          <div className="panel max-lg:hidden">
            <table className="w-full text-sm">
              <caption className="sr-only">
                {tr(
                  "Sectors with their tracked repos, median momentum, 24-hour movement, signals and recent launches",
                )}
              </caption>
              <thead className="sticky top-[calc(var(--header-h)+3.375rem)] z-20 bg-(--panel-top) text-left shadow-[inset_0_-1px_0_var(--border)]">
                <tr className={T.headRow}>
                  <th
                    scope="col"
                    className="label-mono w-10 px-3 py-2 font-normal text-muted-foreground"
                  >
                    <span className="sr-only">{tr("Compare")}</span>
                  </th>
                  <th
                    scope="col"
                    className="label-mono px-3 py-2 font-normal text-muted-foreground"
                  >
                    #
                  </th>
                  {head("name", tr("Sector"), false)}
                  {head("count", tr("Repos"))}
                  {head("median", tr("Median momentum"))}
                  {head("move", tr("24h move"))}
                  {head("gained", tr("Stars in 24h"))}
                  {head("breakout", tr("Signals"), false)}
                  {head("launches", tr("Launched 30d"))}
                  <th scope="col" className="w-10 px-3 py-2">
                    <span className="sr-only">{tr("Details")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const isOpen = open === s.sector;
                  const checked = sel.includes(s.sector);
                  const full = !checked && sel.length >= MAX_COMPARE;
                  const cov = sectorCoverage(s.sector);
                  const detailId = `intel-${s.sector.replace(/\W+/g, "-")}`;
                  return (
                    <Fragment key={s.sector}>
                      <tr style={hueStyle(s.sector)} className={T.row}>
                        <td className="px-1 py-0">
                          <label className="grid size-11 cursor-pointer place-items-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={full}
                              onChange={() => toggle(s.sector)}
                              aria-label={tr("Compare {sector}", { sector: s.sector })}
                              title={full ? tr("Up to 4 sectors at once") : undefined}
                              className="size-5 accent-(--color-signal)"
                            />
                          </label>
                        </td>
                        <td className="label-mono px-3 py-2 text-muted-foreground">
                          {ranks.get(s.sector)}
                        </td>
                        <td className="px-3 py-2">
                          <span className="flex flex-wrap items-center gap-2">
                            <Link
                              to="/sector/$name"
                              params={{ name: s.sector }}
                              className="hue-text inline-flex min-h-9 items-center font-sans text-sm font-bold uppercase hover:underline"
                            >
                              {s.sector}
                              <span className="sr-only"> {tr("sector")}</span>
                            </Link>
                            <NewTag sector={s.sector} className="text-signal" />
                            {cov ? (
                              <span className="label-mono text-muted-foreground">
                                {tr(LEVEL_LABEL[cov.level])}
                              </span>
                            ) : null}
                          </span>
                        </td>
                        <td className="num px-3 py-2 text-right">{num(s.count)}</td>
                        <td className="num px-3 py-2 text-right">
                          <span
                            title={
                              s.medianState === "estimated"
                                ? tr(
                                    "Estimated: fewer than half these repos have all three windows measured",
                                  )
                                : undefined
                            }
                          >
                            {s.medianState === "estimated" ? "≈" : ""}
                            {s.median.toFixed(1)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Movement w={s.windows["24h"]} window="24h" />
                          <span className="label-mono block text-muted-foreground">
                            {tr("{n} measured", { n: num(s.windows["24h"].measured) })}
                          </span>
                        </td>
                        <td className="num px-3 py-2 text-right">
                          {s.windows["24h"].measured > 0 ? (
                            `+${num(s.gained24h)}`
                          ) : (
                            <span className="label-mono text-muted-foreground">
                              {tr("Not yet")}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <SignalMix s={s} />
                        </td>
                        <td className="num px-3 py-2 text-right">{num(s.launches30d)}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={detailId}
                            onClick={() => setOpen(isOpen ? null : s.sector)}
                            className="inline-flex size-9 items-center justify-center text-muted-foreground hover:text-signal"
                          >
                            <ChevronDown
                              className={cn(
                                "size-4 transition-transform motion-reduce:transition-none",
                                isOpen && "rotate-180",
                              )}
                              aria-hidden="true"
                            />
                            <span className="sr-only">
                              {tr("Details for {sector}", { sector: s.sector })}
                            </span>
                          </button>
                        </td>
                      </tr>
                      {isOpen ? (
                        <tr id={detailId} className="border-b border-border/60">
                          <td colSpan={10} className="px-3 pb-4 pt-1">
                            <RowDetail s={s} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="max-w-[75ch] text-xs text-muted-foreground">
        {tr(
          "Growth is the median across repos with a stored reading for that window; fewer than 3 shows Too few. ≈ marks a median momentum that leans on estimates. Signals count how many repos in the sector carry each badge, using the same rules as every repo badge.",
        )}
      </p>
    </div>
  );
}

function RowDetail({ s, stacked = false }: { s: SectorIntel; stacked?: boolean }) {
  const tr = useT();
  const num = useNum();
  return (
    // Sticks to the left edge so a phone sees the whole panel without scrolling the wide table.
    <div
      className={
        stacked
          ? "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3"
          : "sticky left-0 grid w-[min(100%,calc(100vw-3rem))] gap-4 sm:grid-cols-3 lg:w-auto"
      }
    >
      <div className="well min-w-0 p-3">
        <p className="label-mono text-muted-foreground">{tr("Median growth by window")}</p>
        <dl className="mt-2 grid gap-1">
          {WINDOWS.map((w) => (
            <div key={w} className="flex items-center justify-between gap-3">
              <dt className="label-mono">{w}</dt>
              <dd className="text-right">
                <Movement w={s.windows[w]} window={w} />
                <span className="label-mono ml-2 text-muted-foreground">
                  {tr("{n} measured", { n: num(s.windows[w].measured) })}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="well min-w-0 p-3">
        <p className="label-mono text-muted-foreground">{tr("Recent launches")}</p>
        <p className="mt-2 text-sm">
          {tr("{a} in 7 days · {b} in 30 days", { a: num(s.launches7d), b: num(s.launches30d) })}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {tr("{n} of {m} repos have all three windows measured", {
            n: num(s.fullyMeasured),
            m: num(s.count),
          })}
        </p>
      </div>
      <div className="well min-w-0 p-3">
        <p className="label-mono text-muted-foreground">{tr("Loudest repos")}</p>
        {s.top.length ? (
          <ol className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-1">
            {s.top.map((r) => (
              <li key={`${r.owner}/${r.name}`} className="flex items-center justify-between gap-2">
                <Link
                  to="/repo/$owner/$name"
                  params={{ owner: r.owner, name: r.name }}
                  className="min-w-0 truncate font-mono text-sm hover:text-signal"
                >
                  {r.owner}/{r.name}
                </Link>
                <span className="num shrink-0 text-muted-foreground">{r.momentum.toFixed(1)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {tr("No growth evidence yet")}
          </p>
        )}
        <Link
          to="/sector/$name"
          params={{ name: s.sector }}
          className="label-mono mt-2 inline-flex min-h-9 items-center underline underline-offset-4 hover:text-signal"
        >
          {tr("Open {sector}", { sector: s.sector })}
        </Link>
      </div>
    </div>
  );
}

function ComparePanel({
  picked,
  onRemove,
}: {
  picked: SectorIntel[];
  onRemove: (s: string) => void;
}) {
  const tr = useT();
  const num = useNum();
  const rowsDef: { label: string; cell: (s: SectorIntel) => React.ReactNode }[] = [
    { label: tr("Repos"), cell: (s) => num(s.count) },
    {
      label: tr("Median momentum"),
      cell: (s) => `${s.medianState === "estimated" ? "≈" : ""}${s.median.toFixed(1)}`,
    },
    ...WINDOWS.map((w) => ({
      label: tr("{window} move", { window: w }),
      cell: (s: SectorIntel) => <Movement w={s.windows[w]} window={w} />,
    })),
    {
      label: tr("Stars in 24h"),
      cell: (s) => (s.windows["24h"].measured > 0 ? `+${num(s.gained24h)}` : tr("Not yet")),
    },
    { label: tr("Breakout"), cell: (s) => num(s.signals.BREAKOUT) },
    { label: tr("Climbing"), cell: (s) => num(s.signals.CLIMBING) },
    { label: tr("Cooling"), cell: (s) => num(s.signals.COOLING) },
    { label: tr("Launched 30d"), cell: (s) => num(s.launches30d) },
  ];
  return (
    <section aria-label={tr("Sector comparison")} className="panel overflow-x-auto p-3">
      <table className="w-full text-sm">
        <caption className="label-mono mb-2 text-left text-muted-foreground">
          {picked.length === 1
            ? tr("Pick one more sector to compare")
            : tr("Comparing {n} sectors", { n: picked.length })}
        </caption>
        <thead>
          <tr className={T.headRow}>
            <th
              scope="col"
              className="label-mono px-3 py-2 text-left font-normal text-muted-foreground"
            >
              <span className="sr-only">{tr("Figure")}</span>
            </th>
            {picked.map((s) => (
              <th
                key={s.sector}
                scope="col"
                style={hueStyle(s.sector)}
                className="px-3 py-2 text-right font-normal"
              >
                <span className="inline-flex items-center gap-1">
                  <span className="hue-text font-sans text-sm font-bold uppercase">{s.sector}</span>
                  <button
                    type="button"
                    onClick={() => onRemove(s.sector)}
                    className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    <span aria-hidden="true">×</span>
                    <span className="sr-only">
                      {tr("Stop comparing {sector}", { sector: s.sector })}
                    </span>
                  </button>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowsDef.map((r) => (
            <tr key={r.label} className={T.row}>
              <th
                scope="row"
                className="label-mono px-3 py-2 text-left font-normal text-muted-foreground"
              >
                {r.label}
              </th>
              {picked.map((s) => (
                <td key={s.sector} className="num px-3 py-2 text-right">
                  {r.cell(s)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

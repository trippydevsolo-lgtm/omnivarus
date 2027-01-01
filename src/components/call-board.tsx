// The Call board on /calls: every repo past warm-up, ranked by Early Signal, 25 a page, with how
// far each one is from the call line. Page, sector, search and view live in the URL so a page can
// be shared or bookmarked.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { StateBox, T } from "@/components/kit";
import { Pager } from "@/components/pager";
import { SectorChip } from "@/components/repo-bits";
import { CALL_MIN_CONFIDENCE, CALL_THRESHOLD, boardStatus, type BoardStatus } from "@/lib/early";
import { callBoardQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { cn } from "@/lib/utils";

import { useT, useNum } from "@/i18n";

export type BoardSearch = {
  page: number;
  sector: string;
  q: string;
  view: "all" | "near" | "over";
};

const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A 0–100 track with the rule's line marked, so "how close" reads at a glance. */
function Meter({ value, line, label }: { value: number; line: number; label: string }) {
  const over = value >= line;
  return (
    <span
      className="relative block h-1.5 w-full min-w-16 bg-border/60"
      role="img"
      aria-label={label}
    >
      <span
        className={cn("absolute inset-y-0 left-0", over ? "bg-signal" : "bg-foreground/45")}
        style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
      />
      <span
        className="absolute -inset-y-1 w-px bg-hot"
        style={{ left: `${line}%` }}
        aria-hidden="true"
      />
    </span>
  );
}

function StatusTag({ s }: { s: BoardStatus }) {
  const tr = useT();
  if (s.kind === "called")
    return (
      <span
        className="tag border-signal text-signal"
        title={tr("No repeat call until {d}", { d: shortDay(s.again) })}
      >
        {tr("Called {d}", { d: shortDay(s.at) })}
      </span>
    );
  if (s.kind === "over")
    return <span className="tag border-signal text-signal">{tr("Over the line")}</span>;
  // Both gaps are shown when both are short: "1 point to go" alone would promise a call that
  // reaching the score line can't make while confidence is under its line too.
  const evidence =
    (s.kind === "conf" || s.kind === "score") && s.evidence !== null ? (
      <span className="label-mono text-muted-foreground">
        {tr("Evidence on {n} of 100 points", { n: s.evidence })}
      </span>
    ) : null;
  const confTag = (n: number) => (
    <span className="tag border-border text-foreground/85">
      {tr("Needs +{n}% confidence", { n })}
    </span>
  );
  if (s.kind === "conf")
    return (
      <span className="inline-flex flex-col items-start gap-1 md:items-end">
        {confTag(s.need)}
        {evidence}
      </span>
    );
  return (
    <span className="inline-flex flex-col items-start gap-1 md:items-end">
      <span className="flex flex-wrap gap-1 md:justify-end">
        <span className="tag border-border text-muted-foreground">
          {s.need === 1 ? tr("1 point to go") : tr("{n} points to go", { n: s.need })}
        </span>
        {s.confNeed !== null ? confTag(s.confNeed) : null}
      </span>
      {evidence}
    </span>
  );
}

export function CallBoard({
  search,
  onSearch,
  called,
  initial,
  initialFor,
}: {
  search: BoardSearch;
  /** The page the route loader fetched on the server, used for the first render. */
  initial?: unknown;
  initialFor?: BoardSearch;
  onSearch: (next: Partial<BoardSearch>) => void;
  /** Latest call date per repo name, so a called repo shows its call instead of a gap. */
  called: Map<string, string>;
}) {
  const num = useNum();
  const tr = useT();
  const searchId = useId();
  const top = useRef<HTMLDivElement>(null);
  // "updating" and the fade wait for hydration: the first browser render must match the server HTML.
  const hydrated = useHydrated();
  const {
    data,
    isFetching: fetching,
    isPending,
  } = useQuery({
    ...callBoardQuery(search),
    initialData: () =>
      initial && initialFor && JSON.stringify(initialFor) === JSON.stringify(search)
        ? (initial as never)
        : undefined,
    placeholderData: keepPreviousData,
  });
  const [draft, setDraft] = useState(search.q);
  useEffect(() => setDraft(search.q), [search.q]);
  useEffect(() => {
    const clean = draft.replace(/[^A-Za-z0-9._/-]/g, "").slice(0, 80);
    if (clean === search.q) return;
    const id = setTimeout(() => onSearch({ q: clean, page: 1 }), 300);
    return () => clearTimeout(id);
  }, [draft, search.q, onSearch]);

  const isFetching = hydrated && fetching;
  const now = Date.now();
  const total = data?.total ?? 0;
  const size = data?.size ?? 25;
  const pages = Math.max(1, Math.ceil(total / size));
  const offset = (search.page - 1) * size;
  const rows = data?.rows ?? [];
  const failed = Boolean(data && "failed" in data && data.failed);
  const go = (page: number) => {
    onSearch({ page });
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const views = [
    ["all", tr("All")],
    ["near", tr("Within 10 of the line")],
    ["over", tr("Score over the line")],
  ] as const;

  return (
    <div ref={top} className="scroll-mt-[calc(var(--header-h)+5.375rem)]">
      <div className="card flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5 pe-4" role="group" aria-label={tr("Show")}>
          {views.map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={search.view === v}
              onClick={() => onSearch({ view: v, page: 1 })}
              className={cn(
                "label-mono inline-flex min-h-11 items-center whitespace-nowrap border px-3 transition-colors md:min-h-9",
                search.view === v
                  ? "is-on border-signal"
                  : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-2 sm:flex-row lg:justify-end">
          <label className="sr-only" htmlFor={`${searchId}-sector`}>
            {tr("Sector")}
          </label>
          <select
            id={`${searchId}-sector`}
            value={search.sector}
            onChange={(e) => onSearch({ sector: e.target.value, page: 1 })}
            className="field label-mono min-h-11 px-2 md:min-h-9"
          >
            <option value="">{tr("All sectors")}</option>
            {SECTOR_NAMES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="relative sm:w-64">
            <label className="sr-only" htmlFor={`${searchId}-q`}>
              {tr("Find a repo on the board")}
            </label>
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id={`${searchId}-q`}
              type="search"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={tr("Find a repo")}
              className="field min-h-11 w-full pl-8 pr-9 font-mono text-sm md:min-h-9"
            />
            {draft ? (
              <button
                type="button"
                onClick={() => setDraft("")}
                aria-label={tr("Clear search")}
                className="absolute right-0 top-0 inline-flex size-11 items-center justify-center text-muted-foreground hover:text-signal md:size-9"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="label-mono text-muted-foreground" aria-live="polite">
          {isPending
            ? tr("Loading the board…")
            : total === 0
              ? tr("No repos match")
              : total === 1
                ? tr("1 repo matches")
                : tr("{from}–{to} of {total} repos", {
                    from: num(offset + 1),
                    to: num(Math.min(offset + size, total)),
                    total: num(total),
                  })}
          {isFetching && !isPending ? <span> · {tr("updating")}</span> : null}
        </p>
        <Pager
          page={search.page}
          pages={pages}
          onPage={go}
          label={tr("Call board pages, top")}
          compact
        />
      </div>

      {failed ? (
        <StateBox kind="error" className="mt-3">
          {tr("The board could not load just now. Try again in a minute.")}
        </StateBox>
      ) : !isPending && rows.length === 0 ? (
        <StateBox
          kind={search.q || search.sector || search.view !== "all" ? "empty" : "warming"}
          className="mt-3"
        >
          {search.q || search.sector || search.view !== "all"
            ? tr("Nothing on the board matches. Try another sector or clear the search.")
            : tr("Warming up — scores appear once repos have 7 days of readings.")}
        </StateBox>
      ) : (
        <div className={cn("mt-3 transition-opacity", isFetching && "opacity-60")}>
          {/* Phone: one card a repo */}
          <ol className="grid grid-cols-1 gap-3 md:hidden" data-testid="board-cards">
            {rows.map((r, i) => {
              const s = boardStatus(r, called.get(r.full_name) ?? null, now);
              const score = r.early_score ?? 0;
              const conf = r.early_conf ?? 0;
              return (
                <li key={r.id} className="min-w-0">
                  <article className="card row-tap h-full">
                    <span className="flex h-6 items-start gap-1">
                      <span className="card-tab num">
                        #{String(offset + i + 1).padStart(2, "0")}
                      </span>
                      {s.kind === "called" ? (
                        <span className="card-tab" data-tone="signal">
                          {tr("Called {d}", { d: shortDay(s.at) })}
                        </span>
                      ) : null}
                    </span>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 pt-3">
                      <span className="min-w-0">
                        <Link
                          to="/repo/$owner/$name"
                          params={{ owner: r.owner, name: r.name }}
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
                          <span className="min-w-0 break-words font-mono text-sm">
                            <span className="text-muted-foreground">{r.owner}/</span>
                            <wbr />
                            {r.name}
                          </span>
                        </Link>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <SectorChip sector={r.sector} />
                          <span className="label-mono text-muted-foreground">★ {num(r.stars)}</span>
                        </span>
                      </span>
                      <span className="num-display text-3xl leading-none">{score}</span>
                    </div>
                    <dl className="card-stats mt-4 px-4">
                      <div>
                        <dt className="label-mono text-muted-foreground">
                          {tr("Score · line {n}", { n: CALL_THRESHOLD })}
                        </dt>
                        <dd className="mt-2">
                          <Meter
                            value={score}
                            line={CALL_THRESHOLD}
                            label={tr("Early Signal {v} of 100, line at {line}", {
                              v: score,
                              line: CALL_THRESHOLD,
                            })}
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="label-mono text-muted-foreground">
                          {tr("Confidence {v}%", { v: conf })}
                        </dt>
                        <dd className="mt-2">
                          <Meter
                            value={conf}
                            line={CALL_MIN_CONFIDENCE}
                            label={tr("Confidence {v}%, line at {line}%", {
                              v: conf,
                              line: CALL_MIN_CONFIDENCE,
                            })}
                          />
                        </dd>
                      </div>
                    </dl>
                    <div className="card-foot mt-4 px-4 py-3">
                      {s.kind === "called" ? (
                        <span className="label-mono text-muted-foreground">
                          {tr("No repeat call until {d}", { d: shortDay(s.again) })}
                        </span>
                      ) : (
                        <StatusTag s={s} />
                      )}
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: r.owner, name: r.name }}
                        tabIndex={-1}
                        className="btn-cut min-h-11 shrink-0 self-end"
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

          {/* Tablet and up: a table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className={T.table}>
              <caption className="sr-only">
                {tr("Repos past warm-up ranked by Early Signal, with how far each is from a call")}
              </caption>
              <thead>
                <tr className={T.headRow}>
                  <th scope="col" className={cn(T.th, "w-14")}>
                    #
                  </th>
                  <th scope="col" className={T.th}>
                    {tr("Repository")}
                  </th>
                  <th scope="col" className={cn(T.th, "w-[22%]")}>
                    {tr("Early Signal · line {n}", { n: CALL_THRESHOLD })}
                  </th>
                  <th scope="col" className={cn(T.th, "w-[18%]")}>
                    {tr("Confidence · line {n}%", { n: CALL_MIN_CONFIDENCE })}
                  </th>
                  <th scope="col" className={T.thNum}>
                    {tr("Stars")}
                  </th>
                  <th scope="col" className={cn(T.th, "text-right")}>
                    {tr("Status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const s = boardStatus(r, called.get(r.full_name) ?? null, now);
                  const score = r.early_score ?? 0;
                  const conf = r.early_conf ?? 0;
                  return (
                    <tr key={r.id} className={cn(T.row, "row-tap")}>
                      <td className={cn(T.td, "num text-muted-foreground")}>
                        {String(offset + i + 1).padStart(2, "0")}
                      </td>
                      <td className={cn(T.td, "max-w-[22rem]")}>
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
                          <Link
                            to="/repo/$owner/$name"
                            params={{ owner: r.owner, name: r.name }}
                            className="row-link block min-w-0 break-words font-mono hover:text-signal"
                          >
                            <span className="text-muted-foreground">{r.owner}/</span>
                            <wbr />
                            {r.name}
                          </Link>
                        </span>
                        <span className="mt-1 block">
                          <SectorChip sector={r.sector} />
                        </span>
                      </td>
                      <td className={T.td}>
                        <span className="flex items-center gap-3">
                          <span className="num-display w-8 text-lg">{score}</span>
                          <Meter
                            value={score}
                            line={CALL_THRESHOLD}
                            label={tr("Early Signal {v} of 100, line at {line}", {
                              v: score,
                              line: CALL_THRESHOLD,
                            })}
                          />
                        </span>
                      </td>
                      <td className={T.td}>
                        <span className="flex items-center gap-3">
                          <span className="w-10 font-mono tabular-nums">{conf}%</span>
                          <Meter
                            value={conf}
                            line={CALL_MIN_CONFIDENCE}
                            label={tr("Confidence {v}%, line at {line}%", {
                              v: conf,
                              line: CALL_MIN_CONFIDENCE,
                            })}
                          />
                        </span>
                      </td>
                      <td className={T.tdNum}>{num(r.stars)}</td>
                      <td className={cn(T.td, "text-right")}>
                        <StatusTag s={s} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pager
        page={search.page}
        pages={pages}
        onPage={go}
        label={tr("Call board pages")}
        className="mt-4"
      />
    </div>
  );
}

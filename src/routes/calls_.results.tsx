// /calls/results: every Call's 7- and 30-day grades side by side, with today's stars and how each
// graded Call has done since. Grades never change here; "Since the grade" is a separate, labelled
// comparison with the same target. Reads the same stored Calls data as the other tabs: no new query.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useId, useMemo } from "react";
import { z } from "zod";

import { DAY, Outcome, dayTime, growth, type CallRow } from "@/components/call-receipt";
import { CallsShell } from "@/components/calls-shell";
import { StateBox, Tile, TileGrid } from "@/components/kit";
import { Pager } from "@/components/pager";
import { RouteError } from "@/components/route-states";
import {
  RESULT_SHOWS,
  RESULT_SORTS,
  resultRows,
  showRows,
  sortResults,
  summarize,
  type ResultRow,
  type ResultShow,
  type ResultSort,
  type SinceGrade,
} from "@/lib/call-results";
import { CALLED_PAGE_SIZE, pageOf } from "@/lib/called-list";
import { HIT_30D, HIT_7D, MIN_RATE_CALLS, callOutcome, rateText } from "@/lib/early";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";
import { cn } from "@/lib/utils";
import { resultSortReady } from "@/lib/sort-availability";

import { msg, useT, useNum } from "@/i18n";

const searchSchema = z.object({
  page: z.number().int().min(1).max(2000).optional().catch(undefined),
  sort: z.enum(RESULT_SORTS).optional().catch(undefined),
  show: z.enum(RESULT_SHOWS).optional().catch(undefined),
});

const SORT_LABELS: Record<ResultSort, string> = {
  newest: msg("Newest first"),
  oldest: msg("Oldest first"),
  pct7: msg("Biggest 7-day gain"),
  pct30: msg("Biggest 30-day gain"),
  now: msg("Biggest gain today"),
};

const SHOW_LABELS: Record<ResultShow, string> = {
  all: msg("All"),
  hits: msg("Hits"),
  misses: msg("Misses"),
};

const SINCE_LABELS: Record<SinceGrade, string> = {
  holding: msg("Still above target"),
  slipped: msg("Back under target"),
  late: msg("Reached target later"),
  below: msg("Still under target"),
  gone: msg("No reading today"),
};

export const Route = createFileRoute("/calls_/results")({
  validateSearch: searchSchema,
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
  head: () => ({
    meta: [
      { title: "Results — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "Every Omnivarus Call's 7-day and 30-day grade side by side, with its stars today and how it has done since the grade. Grades never change.",
      },
      { property: "og:title", content: previewText("Call results — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Every grade side by side, hits and misses, and which ones held up since.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: ResultsPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("The results could not load. Try again shortly.")}</RouteError>
  ),
});

function ResultsPage() {
  const tr = useT();
  const num = useNum();
  const sortId = useId();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  const calls = data.calls as CallRow[];
  const search = Route.useSearch();
  const picked: ResultSort = search.sort ?? "newest";
  const show: ResultShow = search.show ?? "all";
  const navigate = useNavigate({ from: Route.fullPath });
  const all = useMemo(() => resultRows(calls), [calls]);
  const sum = useMemo(() => summarize(all), [all]);
  const shown = useMemo(() => showRows(all, show), [all, show]);
  // A sort needs 2 graded Calls with its number; until then it can't change the order.
  const ready = (k: ResultSort) => resultSortReady(shown, k);
  const sort: ResultSort = ready(picked) ? picked : "newest";
  const rows = useMemo(() => sortResults(shown, sort), [shown, sort]);
  const view = pageOf(rows, search.page ?? 1);
  const go = (page: number) => {
    void navigate({
      search: (prev) => ({ ...prev, page: page === 1 ? undefined : page }),
      resetScroll: false,
    });
    document.getElementById("results-list")?.scrollIntoView({ block: "start" });
  };
  const rate = (hits: number, graded: number) => (graded === 0 ? null : rateText(hits, graded));
  const few = (graded: number, none: string) =>
    graded === 0
      ? none
      : graded < MIN_RATE_CALLS
        ? graded === 1
          ? tr("1 call graded: too few to judge yet")
          : tr("{n} calls graded: too few to judge yet", { n: graded })
        : tr("Of {n} checked calls", { n: graded });
  const hitsGraded = sum.since.holding + sum.since.slipped;
  const graded = all.filter((r) => r.latest !== null).length;
  // The first 7-day grade still to come, for the empty state.
  const firstDue = all
    .filter((r) => r.g7 === "pending")
    .map((r) => new Date(r.c.called_at).getTime() + 7 * DAY)
    .sort((a, b) => a - b)[0];
  const toCalled = (
    <Link
      to="/calls/called"
      className="underline decoration-border underline-offset-4 hover:text-signal"
    >
      {tr("Already called")}
    </Link>
  );

  return (
    <CallsShell data={data} tab="results">
      <section aria-labelledby="results-heading">
        <p className="label-mono text-muted-foreground">// {tr("Every grade, side by side")}</p>
        <h2 id="results-heading" className="display-md mt-1 uppercase">
          {tr("Results")}
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          {tr(
            "Every Call's 7-day and 30-day grade side by side, with its stars today. A grade is final once it's written and never changes. Since the grade only compares today's stars with the same target the grade used (+{need7}% at 7 days, +{need30}% at 30 days), so you can see which hits held up and which misses got there later.",
            { need7: HIT_7D * 100, need30: HIT_30D * 100 },
          )}
        </p>

        <TileGrid card className="mt-8 grid-cols-2 md:grid-cols-4">
          <Tile
            label={tr("7-day hit rate")}
            info="hitRate"
            value={rate(sum.hits7, sum.graded7)}
            pending={sum.graded7 === 0}
            hint={few(sum.graded7, tr("Needs calls 7 days old"))}
            tone="signal"
          />
          <Tile
            label={tr("30-day hit rate")}
            info="hitRate"
            value={rate(sum.hits30, sum.graded30)}
            pending={sum.graded30 === 0}
            hint={few(sum.graded30, tr("Needs calls 30 days old"))}
            tone="signal"
          />
          <Tile
            label={tr("Hits still above target")}
            value={hitsGraded === 0 ? null : `${sum.since.holding} / ${hitsGraded}`}
            pending={hitsGraded === 0}
            hint={hitsGraded === 0 ? tr("No graded hits yet") : tr("Since the grade")}
          />
          <Tile
            label={tr("Still in play")}
            value={`${num(sum.waiting)} / ${num(calls.length)}`}
            hint={tr("Not graded yet")}
          />
        </TileGrid>

        {sum.waiting > 0 && graded > 0 ? (
          <p className="mt-6 text-sm text-muted-foreground" data-testid="in-play-link">
            {tr("{n} still in play, with their live countdowns, on", { n: num(sum.waiting) })}{" "}
            {toCalled}
          </p>
        ) : null}

        {calls.length === 0 ? (
          <StateBox className="mt-8">{tr("No calls yet. The first one shows here.")}</StateBox>
        ) : graded === 0 ? (
          <StateBox className="mt-8">
            {firstDue !== undefined
              ? tr(
                  "No Call is graded yet. The first 7-day grade is due {date}; until then every Call is on",
                  {
                    date: dayTime(firstDue),
                  },
                )
              : tr("No Call is graded yet. Until the first grade, every Call is on")}{" "}
            {toCalled}
          </StateBox>
        ) : (
          <>
            <div
              id="results-list"
              className="mt-10 flex scroll-mt-[calc(var(--header-h)+5.375rem)] flex-wrap items-center justify-between gap-3"
            >
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
                <div role="group" aria-label={tr("Show")} className="flex flex-wrap gap-1">
                  {RESULT_SHOWS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={k === show}
                      onClick={() =>
                        void navigate({
                          search: (prev) => ({
                            ...prev,
                            show: k === "all" ? undefined : k,
                            page: undefined,
                          }),
                          resetScroll: false,
                        })
                      }
                      className={cn(
                        "label-mono inline-flex min-h-11 items-center border px-3 md:min-h-9",
                        k === show
                          ? "is-on border-signal"
                          : "border-border text-muted-foreground hover:border-signal hover:text-foreground",
                      )}
                    >
                      {tr(SHOW_LABELS[k])}
                    </button>
                  ))}
                </div>
                <label
                  htmlFor={sortId}
                  className="flex w-full min-w-0 items-center gap-2 sm:inline-flex sm:w-auto"
                >
                  <span className="label-mono text-muted-foreground">{tr("Sort")}</span>
                  <select
                    id={sortId}
                    value={sort}
                    onChange={(e) =>
                      void navigate({
                        search: (prev) => ({
                          ...prev,
                          sort:
                            e.target.value === "newest"
                              ? undefined
                              : (e.target.value as ResultSort),
                          page: undefined,
                        }),
                        resetScroll: false,
                      })
                    }
                    className="field label-mono h-11 min-w-0 flex-1 truncate px-3 text-foreground sm:max-w-xs sm:flex-none md:h-9"
                  >
                    {RESULT_SORTS.map((k) => (
                      <option key={k} value={k} disabled={k !== sort && !ready(k)}>
                        {k === sort || ready(k)
                          ? tr(SORT_LABELS[k])
                          : `${tr(SORT_LABELS[k])} · ${k === "pct30" ? tr("Needs 2 day-30 grades") : tr("Needs 2 graded Calls")}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Pager
                page={view.page}
                pages={view.pages}
                onPage={go}
                label={tr("Results pages, top")}
                compact
              />
            </div>

            {view.rows.length === 0 ? (
              <StateBox className="mt-4">{tr("No calls match. Try All.")}</StateBox>
            ) : (
              <ol className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                {view.rows.map((r) => (
                  <ResultItem key={r.c.id} r={r} />
                ))}
              </ol>
            )}
            <Pager
              className="mt-6"
              page={view.page}
              pages={view.pages}
              onPage={go}
              label={tr("Results pages")}
            />
            {view.total > 0 ? (
              <p className="label-mono mt-3 text-muted-foreground">
                {tr("{from}–{to} of {total}", {
                  from: (view.page - 1) * CALLED_PAGE_SIZE + 1,
                  to: (view.page - 1) * CALLED_PAGE_SIZE + view.rows.length,
                  total: view.total,
                })}
              </p>
            ) : null}
          </>
        )}
      </section>
    </CallsShell>
  );
}

function ResultItem({ r }: { r: ResultRow<CallRow> }) {
  const tr = useT();
  const num = useNum();
  const { c, n } = r;
  const [owner = "", name = ""] = c.full_name.split("/");
  // The tab shows the latest final grade: red only for a Miss, green for a Hit.
  const g7 = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null);
  const g30 = callOutcome(c.stars_at_call, c.stars_30d, HIT_30D, c.checked_30d_at ?? null);
  const latest = g30 !== "pending" ? g30 : g7;
  const tone = latest === "hit" ? "signal" : latest === "pending" ? undefined : "miss";
  return (
    <li className="min-w-0" data-testid="result-row">
      <article className="card row-tap h-full">
        <span className="flex h-6 items-start gap-1">
          <Link
            to="/calls/$n"
            params={{ n: String(n) }}
            className="card-tab num hover:brightness-125"
            data-tone={tone}
          >
            {tr("Call #{n}", { n })}
          </Link>
        </span>
        <div className="px-4 pt-3">
          <p className="label-mono text-muted-foreground">{dayTime(c.called_at)}</p>
          <Link
            to="/repo/$owner/$name"
            params={{ owner, name }}
            className="mt-1 inline-flex min-h-11 min-w-0 items-center break-words font-mono text-base hover:text-signal"
          >
            <span className="min-w-0">
              <span className="text-muted-foreground">{owner}/</span>
              <wbr />
              {name}
            </span>
          </Link>
        </div>
        <dl className="card-stats mt-2 px-4">
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Stars at call")}</dt>
            <dd className="mt-1 font-mono text-sm tabular-nums">{num(c.stars_at_call)}</dd>
          </div>
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Stars now")}</dt>
            <dd className="mt-1 font-mono text-sm tabular-nums">
              {c.stars_now === null ? "—" : num(c.stars_now)}
            </dd>
            {c.stars_now !== null ? (
              <dd className="label-mono mt-0.5 text-signal">
                {growth(c.stars_at_call, c.stars_now)}
              </dd>
            ) : null}
          </div>
        </dl>
        {c.stars_now !== null && c.stars_now_at ? (
          <p className="label-mono mt-2 px-4 text-muted-foreground">
            {tr("Stars read {when}", { when: dayTime(c.stars_now_at) })}
          </p>
        ) : null}
        <dl className="mx-4 mt-4 grid grid-cols-1 gap-4 border-t border-border/60 pt-4 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="label-mono text-muted-foreground">{tr("7 days later")}</dt>
            <dd className="mt-1 [&>span]:items-start [&>span]:justify-start [&>span]:text-left">
              <Outcome
                at={c.stars_at_call}
                later={c.stars_7d}
                checkedAt={c.checked_7d_at ?? null}
                stamp
                needed={HIT_7D}
                calledAt={c.called_at}
                afterDays={7}
              />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="label-mono text-muted-foreground">{tr("30 days later")}</dt>
            <dd className="mt-1 [&>span]:items-start [&>span]:justify-start [&>span]:text-left">
              <Outcome
                at={c.stars_at_call}
                later={c.stars_30d}
                checkedAt={c.checked_30d_at ?? null}
                stamp
                needed={HIT_30D}
                calledAt={c.called_at}
                afterDays={30}
              />
            </dd>
          </div>
        </dl>
        <div className="card-foot mt-4 px-4 py-3">
          {r.since ? (
            <span className="flex min-w-0 flex-col items-start gap-1">
              <span className="label-mono text-muted-foreground">{tr("Since the grade")}</span>
              <span
                className={cn(
                  "tag",
                  r.since === "holding" || r.since === "late"
                    ? "border-signal text-signal"
                    : "border-foreground text-foreground",
                )}
                data-testid="since-grade"
              >
                {tr(SINCE_LABELS[r.since])}
              </span>
              {r.pctSince !== null && c.stars_now !== null ? (
                <span
                  className="font-mono text-xs tabular-nums text-muted-foreground"
                  data-testid="growth-since-reading"
                >
                  {r.latest === 30
                    ? tr("{pct} since the 30-day reading", {
                        pct: growth(c.stars_30d ?? 0, c.stars_now),
                      })
                    : tr("{pct} since the 7-day reading", {
                        pct: growth(c.stars_7d ?? 0, c.stars_now),
                      })}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="label-mono text-muted-foreground">{tr("Not graded yet")}</span>
          )}
          <Link
            to="/calls/$n"
            params={{ n: String(n) }}
            className="btn-cut min-h-11 self-end md:pointer-fine:min-h-9"
            aria-label={tr("Open the receipt for Call #{n}", { n })}
          >
            {tr("Receipt")}
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </article>
    </li>
  );
}

// /calls/called: every Call, 25 a page, with Next/Previous, Go to page and sorts. Repos called in
// the last 30 days can't be called again yet, so they live here instead of on the Call board.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useId, useMemo } from "react";
import { z } from "zod";

import { CalledRow } from "@/components/already-called";
import type { CallRow } from "@/components/call-receipt";
import { CallsShell } from "@/components/calls-shell";
import { Pager } from "@/components/pager";
import { RouteError } from "@/components/route-states";
import { StateBox, T } from "@/components/kit";
import { cn } from "@/lib/utils";
import {
  CALLED_PAGE_SORTS,
  coolingDown,
  numbered,
  pageOf,
  sortCalled,
  type CalledSort,
} from "@/lib/called-list";
import { HIT_7D, NO_REPEAT_DAYS } from "@/lib/early";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";

import { msg, useT, useNum } from "@/i18n";

const searchSchema = z.object({
  page: z.number().int().min(1).max(2000).optional().catch(undefined),
  sort: z.enum(CALLED_PAGE_SORTS).optional().catch(undefined),
});

const SORT_LABELS: Record<(typeof CALLED_PAGE_SORTS)[number], string> = {
  newest: msg("Newest first"),
  oldest: msg("Oldest first"),
  progress: msg("Closest to target"),
  due: msg("Grade due soonest"),
};

export const Route = createFileRoute("/calls_/called")({
  validateSearch: searchSchema,
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
  head: () => ({
    meta: [
      { title: "Already called — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "Every repo Omnivarus has called, with its stars since the call, its 7-day target and its receipt. Hits and misses both.",
      },
      { property: "og:title", content: previewText("Already called — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Every Call so far, sortable, with stars since the call and the 7-day target.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: CalledPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The list of calls could not load. Try again shortly.")}
    </RouteError>
  ),
});

function CalledPage() {
  const num = useNum();
  const tr = useT();
  const sortId = useId();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  const calls = data.calls as CallRow[];
  const search = Route.useSearch();
  const sort: CalledSort = search.sort ?? "newest";
  const navigate = useNavigate({ from: Route.fullPath });
  // Read once per visit; only the "can be called again" tags and countdowns depend on it.
  const now = useMemo(() => Date.now(), []);
  const sorted = useMemo(() => sortCalled(numbered(calls), sort), [calls, sort]);
  const view = pageOf(sorted, search.page ?? 1);
  const cooling = calls.filter((c) => coolingDown(c, now)).length;
  const go = (page: number) => {
    void navigate({
      search: (prev) => ({ ...prev, page: page === 1 ? undefined : page }),
      resetScroll: false,
    });
    document.getElementById("called-list")?.scrollIntoView({ block: "start" });
  };

  return (
    <CallsShell data={data} tab="called">
      <section aria-labelledby="called-heading">
        <p className="label-mono text-muted-foreground">
          <span className="text-signal">//</span> {tr("Every call so far")}
        </p>
        <h2 id="called-heading" className="display-md mt-1 uppercase">
          {tr("Already called")}
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          {tr(
            "Every repo Omnivarus has called. A repo called in the last {days} days isn't called again yet, so it sits here instead of on the Call board. A call is graded only on its stars 7 and 30 days later; today's score is shown for context and never changes the grade.",
            { days: NO_REPEAT_DAYS },
          )}
        </p>
        <p className="label-mono mt-3 text-muted-foreground">
          {calls.length === 1 ? tr("1 call") : tr("{n} calls", { n: num(calls.length) })}
          {" · "}
          {tr("{n} can't be called again yet", { n: cooling })}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {tr("Final grades, hit rates and how each Call has done since:")}{" "}
          <Link
            to="/calls/results"
            className="underline decoration-border underline-offset-4 hover:text-signal"
          >
            {tr("Results")}
          </Link>
        </p>

        {calls.length === 0 ? (
          <StateBox className="mt-6">{tr("No calls yet. The first one shows here.")}</StateBox>
        ) : (
          <>
            <div id="called-list" className="mt-6 scroll-mt-[calc(var(--header-h)+5.375rem)]">
              <div className={cn(T.bar, "flex-row items-center")}>
                <label
                  htmlFor={sortId}
                  className="flex min-w-0 flex-1 items-center gap-2 lg:flex-none"
                >
                  <span className="label-mono text-muted-foreground">{tr("Sort")}</span>
                  <select
                    id={sortId}
                    value={sort}
                    onChange={(e) =>
                      void navigate({
                        search: {
                          sort:
                            e.target.value === "newest"
                              ? undefined
                              : (e.target.value as (typeof CALLED_PAGE_SORTS)[number]),
                        },
                        resetScroll: false,
                      })
                    }
                    className="field label-mono h-11 min-w-0 flex-1 px-3 text-foreground md:h-9 lg:flex-none"
                  >
                    {CALLED_PAGE_SORTS.map((k) => (
                      <option key={k} value={k}>
                        {tr(SORT_LABELS[k])}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-3 flex justify-end">
                <Pager
                  page={view.page}
                  pages={view.pages}
                  onPage={go}
                  label={tr("Already called pages, top")}
                  compact
                />
              </div>
            </div>
            {sort === "progress" ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {tr(
                  "Graded calls use their 7-day reading; calls still running use the latest reading, so their place can change until the grade. Every call has the same +{need}% target.",
                  { need: HIT_7D * 100 },
                )}
              </p>
            ) : null}
            <ol className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {view.rows.map(({ c, n }) => (
                <CalledRow key={c.id} c={c} n={n} now={now} />
              ))}
            </ol>
            <Pager
              className="mt-6"
              page={view.page}
              pages={view.pages}
              onPage={go}
              label={tr("Already called pages")}
            />
            <p className="label-mono mt-3 text-muted-foreground">
              {tr("{from}–{to} of {total}", {
                from: (view.page - 1) * 25 + 1,
                to: (view.page - 1) * 25 + view.rows.length,
                total: view.total,
              })}
            </p>
          </>
        )}
      </section>
    </CallsShell>
  );
}

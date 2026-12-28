// /calls/board: every repo past warm-up, ranked by Early Signal, 25 a page, with how far each is
// from the call line. Its page, sector, search and view live in the URL.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useCallback, useMemo } from "react";
import { z } from "zod";

import { recentCalls } from "@/components/already-called";
import { CallBoard, type BoardSearch } from "@/components/call-board";
import type { CallRow } from "@/components/call-receipt";
import { CallsShell } from "@/components/calls-shell";
import { DocsLink } from "@/components/kit";
import { RouteError } from "@/components/route-states";
import { CALL_MIN_CONFIDENCE, CALL_THRESHOLD, WARMUP_DAYS } from "@/lib/early";
import { shareImage, previewText } from "@/lib/feeds";
import { callBoardQuery, callsQuery } from "@/lib/radar.queries";

import { msg, useT } from "@/i18n";

const searchSchema = z.object({
  page: z.number().int().min(1).max(2000).optional().catch(undefined),
  sector: z.string().max(40).optional().catch(undefined),
  q: z
    .string()
    .max(80)
    .regex(/^[A-Za-z0-9._/-]*$/)
    .optional()
    .catch(undefined),
  view: z.enum(["all", "near", "over"]).optional().catch(undefined),
});

const boardFrom = (s: z.infer<typeof searchSchema>): BoardSearch => ({
  page: s.page ?? 1,
  sector: s.sector ?? "",
  q: s.q ?? "",
  view: s.view ?? "all",
});

export const Route = createFileRoute("/calls_/board")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => boardFrom(search),
  loader: async ({ context, deps }) => {
    // The board's page is fetched alongside so it is in the first HTML, but it never blocks the
    // header: if it fails, the board loads in the browser instead.
    // The board page is returned with the loader data (not only prefetched) so the browser's
    // first render has the same rows as the server HTML and hydration matches.
    const [calls, board] = await Promise.all([
      context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
      context.queryClient.ensureQueryData(callBoardQuery(deps)).catch(() => null),
    ]);
    return { calls, board, deps };
  },
  head: () => ({
    meta: [
      { title: "Call board — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "Every repo past its 7-day warm-up, ranked by Early Signal, with how far each one is from a dated call.",
      },
      { property: "og:title", content: previewText("Call board — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Every repo past warm-up, ranked by Early Signal, and how close each is to a call.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: Board,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The call board could not load. Try again shortly.")}
    </RouteError>
  ),
});

function Board() {
  const tr = useT();
  const loaded = Route.useLoaderData();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: loaded.calls });
  const calls = data.calls as CallRow[];
  const search = boardFrom(Route.useSearch());
  const navigate = useNavigate({ from: Route.fullPath });
  const onSearch = useCallback(
    (next: Partial<BoardSearch>) =>
      void navigate({
        search: (prev) => {
          const b = { ...boardFrom(prev), ...next };
          return {
            page: b.page === 1 ? undefined : b.page,
            sector: b.sector || undefined,
            q: b.q || undefined,
            view: b.view === "all" ? undefined : b.view,
          };
        },
        resetScroll: false,
        replace: true,
      }),
    [navigate],
  );
  const cooling = useMemo(() => recentCalls(calls, Date.now()).length, [calls]);
  const called = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of calls) if (!m.has(c.full_name)) m.set(c.full_name, c.called_at);
    return m;
  }, [calls]);

  return (
    <CallsShell data={data} tab="board">
      <section id="board" className="scroll-mt-44" aria-labelledby="board-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-mono text-muted-foreground">
              <span className="text-signal">//</span> {tr("Next in line")}
            </p>
            <h2
              id="board-heading"
              className="mt-1 font-display text-2xl font-bold uppercase sm:text-3xl"
            >
              {tr("Call board")}
            </h2>
          </div>
          <DocsLink to="early-signal">{tr("What goes into the score")}</DocsLink>
        </div>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          {tr(
            "Every repo past its {days} days of warm-up, ranked by Early Signal. A repo is called at the hourly reading where its score is {threshold} or more and its confidence {conf}% or more. The pink mark on each bar is that line.",
            { days: WARMUP_DAYS, threshold: CALL_THRESHOLD, conf: CALL_MIN_CONFIDENCE },
          )}
        </p>
        {cooling > 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {cooling === 1
              ? tr(
                  "1 repo was called in the last 30 days, so it isn't on the board or in its count.",
                )
              : tr(
                  "{n} repos were called in the last 30 days, so they aren't on the board or in its count.",
                  { n: cooling },
                )}{" "}
            <Link
              to="/calls/called"
              className="inline-flex min-h-11 items-center gap-1 text-signal underline decoration-signal/40 underline-offset-4 hover:decoration-signal md:min-h-0"
            >
              {tr("See them in Already called")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </p>
        ) : null}
        <div className="mt-6">
          <CallBoard
            search={search}
            onSearch={onSearch}
            called={called}
            initial={loaded.board ?? undefined}
            initialFor={loaded.deps}
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "Not a forecast. Scores move every hour, flagged and adult-content repos are left out, and community votes never change a score.",
          )}
        </p>
      </section>
    </CallsShell>
  );
}

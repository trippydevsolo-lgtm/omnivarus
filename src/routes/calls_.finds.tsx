// /calls/finds: everything the daily discovery sweep found, newest first, 20 a page, with the time
// of each repo's first reading on Omnivarus. The page lives in the URL.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { z } from "zod";

import { CallsShell } from "@/components/calls-shell";
import { DocsLink } from "@/components/kit";
import { RouteError } from "@/components/route-states";
import { SweepFinds } from "@/components/sweep-finds";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery, sweepFindsQuery } from "@/lib/radar.queries";

import { msg, useT } from "@/i18n";

const searchSchema = z.object({
  page: z.number().int().min(1).max(500).optional().catch(undefined),
  oldest: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute("/calls_/finds")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ page: search.page ?? 1, oldest: !!search.oldest }),
  // The finds page is read with the page itself and returned with the loader data, so the table
  // is in the first HTML instead of growing in after load (it was the page's one layout shift),
  // and the browser's first render matches it. A failed read falls back to loading in the browser.
  loader: async ({ context, deps }) => {
    const [calls, finds] = await Promise.all([
      context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
      context.queryClient
        .ensureQueryData(sweepFindsQuery(deps.page, deps.oldest))
        .catch(() => null),
    ]);
    return { calls, finds, page: deps.page, oldest: deps.oldest };
  },
  head: () => ({
    meta: [
      { title: "Sweep finds — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "Every new repo Omnivarus's daily discovery sweep found, newest first, with the time of its first reading.",
      },
      { property: "og:title", content: previewText("Sweep finds — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "New repos the daily sweep found, each with the time Omnivarus first read it.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: Finds,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The sweep finds could not load. Try again shortly.")}
    </RouteError>
  ),
});

function Finds() {
  const tr = useT();
  const loaded = Route.useLoaderData();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: loaded.calls });
  const search = Route.useSearch();
  const page = search.page ?? 1;
  const oldest = !!search.oldest;
  const navigate = useNavigate({ from: Route.fullPath });
  const onPage = useCallback(
    (p: number) =>
      void navigate({
        search: (prev) => ({ ...prev, page: p === 1 ? undefined : p }),
        resetScroll: false,
        replace: true,
      }),
    [navigate],
  );

  return (
    <CallsShell data={data} tab="finds">
      <section id="finds" className="scroll-mt-44" aria-labelledby="finds-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-mono text-muted-foreground">
              <span className="text-signal">//</span> {tr("Discovery sweep")}
            </p>
            <h2
              id="finds-heading"
              className="mt-1 font-display text-2xl font-bold uppercase sm:text-3xl"
            >
              {tr("Sweep finds")}
            </h2>
          </div>
          <DocsLink to="called-it">{tr("How finds are dated")}</DocsLink>
        </div>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          {tr(
            "Once a day the sweep looks for new repos already picking up stars, whatever their sector. Every find stays listed here, newest first, with the time of its first reading on Omnivarus.",
          )}
        </p>
        <div className="mt-6">
          <SweepFinds
            page={page}
            onPage={onPage}
            oldest={oldest}
            onOrder={(next) =>
              void navigate({
                search: { oldest: next || undefined },
                resetScroll: false,
                replace: true,
              })
            }
            initial={
              loaded.page === page && loaded.oldest === oldest
                ? (loaded.finds ?? undefined)
                : undefined
            }
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "The found time is accurate to the hourly reading. Found stars are the first star reading on file. Star readings are kept for 30 days, so a find older than that shows only today's stars. Repos that are later flagged, made private or deleted drop out of the list.",
          )}
        </p>
      </section>
    </CallsShell>
  );
}

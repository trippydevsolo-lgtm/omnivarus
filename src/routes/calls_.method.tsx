// /calls/method: the fixed rules for a call and a hit, and the early evidence gathered while
// scores warm up.
import { useSuspenseQuery } from "@tanstack/react-query";
import { docsTo } from "@/lib/docs-topics";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { CallsShell } from "@/components/calls-shell";
import { Panel, StateBox } from "@/components/kit";
import { RouteError } from "@/components/route-states";
import { CALL_MIN_CONFIDENCE, CALL_THRESHOLD, HIT_30D, HIT_7D, WARMUP_DAYS } from "@/lib/early";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";

import { msg, useT, useNum } from "@/i18n";

export const Route = createFileRoute("/calls_/method")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
  head: () => ({
    meta: [
      { title: "How a call is made — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "The fixed rules behind every Omnivarus call and hit, and the early evidence gathered while scores warm up.",
      },
      { property: "og:title", content: previewText("How a call is made — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "The rules for a call and a hit, fixed in advance, and the early evidence behind the scores.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: Method,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("This page could not load. Try again shortly.")}</RouteError>
  ),
});

function Method() {
  const num = useNum();
  const tr = useT();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  return (
    <CallsShell data={data} tab="method">
      <div className="grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2">
        <div id="how" className="scroll-mt-[calc(var(--header-h)+5.375rem)]">
          <Panel
            level={2}
            title={tr("How a call is made")}
            info="call"
            note={tr(
              "The score is a signal, not advice. The rules are fixed in advance so a call can't be picked after the fact.",
            )}
          >
            <ol className="well divide-y divide-border text-sm">
              {[
                [
                  "The line",
                  tr(
                    "Early Signal of {callThreshold} or more, with confidence of {callMinConfidence}% or more.",
                    { callThreshold: CALL_THRESHOLD, callMinConfidence: CALL_MIN_CONFIDENCE },
                  ),
                ],
                [
                  "Warm-up",
                  tr("No call before a repo has {warmupDays} days of readings.", {
                    warmupDays: WARMUP_DAYS,
                  }),
                ],
                [
                  "The receipt",
                  "The date, score and star count are stored at that moment and never edited.",
                ],
                [
                  "The outcome",
                  tr(
                    "A hit is at least +{hit7d}% stars after 7 days, or +{hit30d}% after 30. Anything less is a miss.",
                    { hit7d: HIT_7D * 100, hit30d: HIT_30D * 100 },
                  ),
                ],
                ["No repeats", "The same repo isn't called again within 30 days."],
              ].map(([title, text]) => (
                <li key={title} className="bg-background p-4">
                  <p className="label-mono text-muted-foreground">{title}</p>
                  <p className="mt-1 text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
            <Link
              {...docsTo("early-signal")}
              className="label-mono mt-2 inline-flex min-h-11 items-center gap-1.5 text-foreground underline underline-offset-4 hover:text-signal"
            >
              {tr("Read the full method")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </Panel>
        </div>

        <div id="evidence" className="scroll-mt-[calc(var(--header-h)+5.375rem)]">
          <Panel
            level={2}
            title={tr("Early evidence")}
            note={tr(
              "Gathered from Hacker News and each repo's public activity while scores warm up. About ten repos are checked an hour.",
            )}
          >
            {data.evidence.length === 0 ? (
              <StateBox kind="warming">
                {tr("Gathering — the first findings appear within a few hours.")}
              </StateBox>
            ) : (
              <ul className="well divide-y divide-border">
                {data.evidence.map(({ repo, ext }) => (
                  <li
                    key={repo.id}
                    className="row-tap grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-background p-4 hover:bg-surface/60"
                  >
                    <span className="min-w-0">
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: repo.owner, name: repo.name }}
                        className="row-link block truncate font-mono text-sm hover:text-signal"
                      >
                        <span className="text-muted-foreground">{repo.owner}/</span>
                        {repo.name}
                      </Link>
                      {ext?.hn?.top_title ? (
                        <span className="mt-1 block truncate text-sm text-muted-foreground">
                          “{ext.hn.top_title}”
                        </span>
                      ) : null}
                    </span>
                    <span className="flex flex-col items-end gap-1 text-right">
                      {ext?.hn && ext.hn.points > 0 ? (
                        <span className="label-mono text-signal">
                          {num(ext.hn.points)} {tr("HN points")}
                        </span>
                      ) : null}
                      {ext?.notable && ext.notable.count > 0 ? (
                        <span className="label-mono text-foreground/85">
                          {tr("{count} notable stargazer", { count: ext.notable.count })}
                          {ext.notable.count === 1 ? "" : "s"}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </CallsShell>
  );
}

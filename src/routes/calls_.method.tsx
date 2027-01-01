// /calls/method: how a Call works, as a short lesson for someone new to Omnivarus. Four steps, one
// real Call as the example, four words to know. The formulas live in Docs; the evidence list has its
// own tab (/calls/evidence), and old /calls/method#evidence links forward there.
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, Eye, Gauge, Megaphone } from "lucide-react";
import { useEffect } from "react";

import type { CallRow } from "@/components/call-receipt";
import { CallsShell } from "@/components/calls-shell";
import { RouteError } from "@/components/route-states";
import { exampleCall } from "@/lib/call-example";
import { docsTo } from "@/lib/docs-topics";
import {
  CALL_MIN_CONFIDENCE,
  CALL_THRESHOLD,
  HIT_30D,
  HIT_7D,
  NO_REPEAT_DAYS,
  WARMUP_DAYS,
  callOutcome,
} from "@/lib/early";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";

import { msg, useNum, useT } from "@/i18n";

export const Route = createFileRoute("/calls_/method")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
  head: () => ({
    meta: [
      { title: "How a Call works — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "New here? How Omnivarus watches young repos, scores them, makes a public Call and grades it 7 and 30 days later, in four steps.",
      },
      { property: "og:title", content: previewText("How a Call works — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Watch, score, call, grade: the four steps behind every Omnivarus Call, with a real example.",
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
  const navigate = useNavigate();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  // Old links to the evidence half of this page now open its own tab.
  useEffect(() => {
    if (window.location.hash === "#evidence")
      void navigate({ to: "/calls/evidence", replace: true });
  }, [navigate]);
  const ex = exampleCall(data.calls as CallRow[]);

  const steps = [
    {
      icon: Eye,
      title: msg("Watch"),
      text: tr(
        "Every hour, Omnivarus reads the stars of thousands of young GitHub repos and notes how fast each one is growing.",
      ),
    },
    {
      icon: Gauge,
      title: msg("Score"),
      text: tr(
        "After {warmupDays} days of readings, each repo gets an Early Signal from 0 to 100: how much its growth looks like the start of a breakout.",
        { warmupDays: WARMUP_DAYS },
      ),
    },
    {
      icon: Megaphone,
      title: msg("Call"),
      text: tr(
        "When the score reaches {callThreshold} and confidence reaches {callMinConfidence}%, Omnivarus makes a Call in public and keeps a receipt that is never edited.",
        { callThreshold: CALL_THRESHOLD, callMinConfidence: CALL_MIN_CONFIDENCE },
      ),
    },
    {
      icon: BadgeCheck,
      title: msg("Grade"),
      text: tr(
        "7 days later the stars are counted again. At least +{hit7d}% is a hit; anything less is a miss. A second grade follows at 30 days (+{hit30d}%).",
        { hit7d: HIT_7D * 100, hit30d: HIT_30D * 100 },
      ),
    },
  ];

  const words = [
    [
      msg("Early Signal"),
      tr(
        "A score from 0 to 100 for how a repo's stars are growing compared with repos its age. It's a signal, not advice.",
      ),
    ],
    [
      msg("Confidence"),
      tr(
        "How much the score has to go on: it grows with more days of readings and more measured evidence. A high score with low confidence waits.",
      ),
    ],
    [
      msg("Receipt"),
      tr(
        "The date, score and star count saved the moment a Call is made, so nobody can pick winners after the fact.",
      ),
    ],
    [
      msg("Hit and miss"),
      tr(
        "The only thing a grade looks at is stars: the target is fixed before the Call, and the score on grading day doesn't count.",
      ),
    ],
  ] as const;

  const outcome = ex
    ? callOutcome(ex.c.stars_at_call, ex.c.stars_7d, HIT_7D, ex.c.checked_7d_at ?? null)
    : null;
  const pct =
    ex && ex.c.stars_7d !== null
      ? ((ex.c.stars_7d - ex.c.stars_at_call) / ex.c.stars_at_call) * 100
      : null;

  return (
    <CallsShell data={data} tab="method">
      <section
        aria-labelledby="how-heading"
        id="how"
        className="scroll-mt-[calc(var(--header-h)+5.375rem)]"
      >
        <h2 id="how-heading" className="display-md uppercase">
          {tr("How a Call works")}
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          {tr(
            "A Call is Omnivarus saying in public, before it happens, that a young repo is about to grow fast. Then it checks whether it was right. Here is the whole idea in four steps.",
          )}
        </p>

        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="card flex flex-col gap-3 p-5">
              <span className="card-tab">{String(i + 1).padStart(2, "0")}</span>
              <Icon className="size-5 text-signal" aria-hidden="true" />
              <h3 className="font-display text-lg uppercase">{tr(title)}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>

        {ex && pct !== null ? (
          <div className="card mt-6 p-5">
            <p className="label-mono text-muted-foreground">
              {tr("A real example: Call #{n}", { n: ex.n })}
            </p>
            <p className="mt-2 text-foreground">
              {tr(
                "{repo} was called with {from} stars. 7 days later it had {to}, a change of {pct}%.",
                {
                  repo: ex.c.full_name,
                  from: num(ex.c.stars_at_call),
                  to: num(ex.c.stars_7d ?? 0),
                  pct: `${pct >= 0 ? "+" : ""}${num(Math.round(pct * 10) / 10)}`,
                },
              )}{" "}
              <span className={outcome === "hit" ? "text-signal" : "text-destructive"}>
                {outcome === "hit"
                  ? tr("The target was +{hit7d}%, so it was graded a hit.", { hit7d: HIT_7D * 100 })
                  : tr("The target was +{hit7d}%, so it was graded a miss.", {
                      hit7d: HIT_7D * 100,
                    })}
              </span>
            </p>
            <Link
              to="/calls/$n"
              params={{ n: String(ex.n) }}
              className="label-mono mt-3 inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4 hover:text-signal"
            >
              {tr("Open its receipt")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : null}

        <h3 className="display-sm mt-10 uppercase">{tr("Words to know")}</h3>
        <dl className="card mt-3 divide-y divide-border">
          {words.map(([term, text]) => (
            <div key={term} className="grid gap-1 p-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
              <dt className="label-mono text-foreground">{tr(term)}</dt>
              <dd className="text-sm text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-6 max-w-3xl text-sm text-muted-foreground">
          {tr(
            "A Call says nothing about whether the code is safe or good to use: each repo's dossier covers that. The same repo isn't called again within {days} days.",
            { days: NO_REPEAT_DAYS },
          )}
        </p>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
          <Link
            {...docsTo("early-signal")}
            className="label-mono inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4 hover:text-signal"
          >
            {tr("Read the full method")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/calls/evidence"
            className="label-mono inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4 hover:text-signal"
          >
            {tr("See the early evidence")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/calls/board"
            className="label-mono inline-flex min-h-11 items-center gap-1.5 underline underline-offset-4 hover:text-signal"
          >
            {tr("Who is close to a Call")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </CallsShell>
  );
}

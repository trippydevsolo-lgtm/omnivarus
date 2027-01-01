import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { T } from "@/components/kit";
import { CallsNextCard, CallsShell } from "@/components/calls-shell";
import {
  CALL_MIN_CONFIDENCE,
  CALL_THRESHOLD,
  HIT_30D,
  HIT_7D,
  WARMUP_DAYS,
  callOutcome,
  untilWarm,
} from "@/lib/early";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";
import { DAY, Outcome, Receipt, day, type CallRow } from "@/components/call-receipt";
import { GradeCountdown } from "@/components/grade-countdown";
import { dueAt, judgedStars, pctGain, progress, topCalls } from "@/lib/called-list";
import { cn } from "@/lib/utils";

import { msg, useT, useNum } from "@/i18n";
// Links from before the split (board and finds were sections of this page) still land in the right place.
const legacySearch = z.object({
  page: z.number().int().min(1).max(2000).optional().catch(undefined),
  sector: z.string().max(40).optional().catch(undefined),
  q: z
    .string()
    .max(80)
    .regex(/^[A-Za-z0-9._/-]*$/)
    .optional()
    .catch(undefined),
  view: z.enum(["all", "near", "over"]).optional().catch(undefined),
  fp: z.number().int().min(1).max(500).optional().catch(undefined),
});

export const Route = createFileRoute("/calls")({
  validateSearch: legacySearch,
  beforeLoad: ({ search }) => {
    const { page, sector, q, view, fp } = search;
    if (page || sector || q || view)
      throw redirect({ to: "/calls/board", search: { page, sector, q, view }, statusCode: 301 });
    if (fp) throw redirect({ to: "/calls/finds", search: { page: fp }, statusCode: 301 });
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
  head: () => ({
    meta: [
      { title: "Called it — Omnivarus's public track record" },
      {
        name: "description",
        content:
          "Every time a repo's Early Signal crosses the line, Omnivarus logs a dated call and shows what happened 7 and 30 days later. Hits and misses both.",
      },
      { property: "og:title", content: previewText("Called it — Omnivarus's public track record") },
      {
        property: "og:description",
        content: previewText(
          "Dated calls on open-source repos, with the outcome 7 and 30 days later. Hits and misses both.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: Calls,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The track record could not load. Try again shortly.")}
    </RouteError>
  ),
  notFoundComponent: () => null,
});

/** The current time, ticking each minute, only after the page has loaded (so server and browser render the same first). */
function useMinuteClock(active: boolean) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** Shown while no call exists yet: a countdown to the first possible call and an example of what a receipt will hold. */
type Nearest = {
  full_name: string;
  owner: string;
  name: string;
  early_score: number | null;
  early_conf: number | null;
  early_days: number;
};

function WarmingCalls({ since, nearest = [] }: { since?: string | null; nearest?: Nearest[] }) {
  const tr = useT();
  const first = since ? new Date(since).getTime() + WARMUP_DAYS * DAY : null;
  const now = useMinuteClock(first !== null);
  const left = first !== null && now !== null ? first - now : null;
  const parts =
    left !== null && left > 0
      ? ([
          [Math.floor(left / DAY), "days"],
          [Math.floor((left % DAY) / 3_600_000), "hours"],
          [Math.floor((left % 3_600_000) / 60_000), "min"],
        ] as const)
      : null;
  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="well p-6">
        <p className="label-mono text-muted-foreground">
          {left !== null && left <= 0 ? tr("Calls") : tr("First possible call")}
        </p>
        {first === null ? (
          <p className="mt-3 text-muted-foreground">
            {tr("Readings haven't started yet, so the countdown starts with the first reading.")}
          </p>
        ) : parts ? (
          <p className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            {parts.map(([value, unit]) => (
              <span key={unit} className="inline-flex items-baseline gap-2">
                <span className="num-display text-5xl sm:text-6xl">
                  {String(value).padStart(2, "0")}
                </span>
                <span className="label-mono text-muted-foreground">{unit}</span>
              </span>
            ))}
          </p>
        ) : left !== null ? (
          <p className="display-md mt-3 uppercase">{tr("Calls are open")}</p>
        ) : (
          <p className="mt-3 num-display text-4xl">{day(first)}</p>
        )}
        <p className="mt-4 text-sm text-muted-foreground">
          {tr("No call can be made before a repo has {WARMUP_DAYS} days of readings.", {
            WARMUP_DAYS,
          })}
          {since && first !== null && (left === null || left > 0)
            ? tr(" Readings began {since}, so the earliest call can come on {first} (UTC).", {
                since: day(since),
                first: day(first),
              })
            : ""}
          {left !== null && left <= 0
            ? tr(
                " Each repo counts its own 7 days from when Omnivarus started reading it, so most joined later. A call appears here as soon as one qualifies.",
              )
            : ""}
        </p>
        {left !== null && left <= 0 && nearest.length > 0 ? (
          <div className="mt-5">
            <p className="label-mono text-muted-foreground">{tr("Closest to qualifying")}</p>
            <ul className="mt-2 divide-y divide-border/60 border-y border-border/60">
              {nearest.map((r) => {
                const wait = untilWarm(r.early_days);
                return (
                  <li
                    key={r.full_name}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2"
                  >
                    <Link
                      to="/repo/$owner/$name"
                      params={{ owner: r.owner, name: r.name }}
                      className="inline-flex min-h-6 items-center truncate font-mono text-sm hover:text-signal"
                    >
                      {r.full_name}
                    </Link>
                    <span className="label-mono whitespace-nowrap text-muted-foreground">
                      {tr("Score {score} · conf {conf}%", {
                        score: r.early_score ?? 0,
                        conf: r.early_conf ?? 0,
                      })}{" "}
                      ·{" "}
                      {wait.unit === "h"
                        ? tr("7 days in about {n} h", { n: wait.n })
                        : tr("7 days in about {n} days", { n: wait.n })}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              {tr(
                "Not a forecast: a repo is called only if, at that hour's reading, its score is still {threshold} or more with confidence {conf}% or more.",
                { threshold: CALL_THRESHOLD, conf: CALL_MIN_CONFIDENCE },
              )}
            </p>
          </div>
        ) : null}
        <Link
          to="/calls/board"
          search={{ view: "near" }}
          className="label-mono mt-2 inline-flex min-h-11 items-center gap-1.5 text-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("See the repos closest to a call")}{" "}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <figure className="well p-6">
        <p className="label-mono text-muted-foreground">
          {tr("Example receipt · not a real call")}
        </p>
        <dl className="mt-4 divide-y divide-border/60 text-sm">
          {[
            ["Called", "The date and time, stored once"],
            ["Repository", "owner/name"],
            ["Score", `${CALL_THRESHOLD} or more, confidence ${CALL_MIN_CONFIDENCE}% or more`],
            ["Stars at call", "Recorded at that moment, never edited"],
            [
              "7 days later",
              tr("Hit at +{hit7d}% stars or more, otherwise Miss", { hit7d: HIT_7D * 100 }),
            ],
            [
              "30 days later",
              tr("Hit at +{hit30d}% stars or more, otherwise Miss", { hit30d: HIT_30D * 100 }),
            ],
          ].map(([label, text]) => (
            <div key={label} className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 py-2">
              <dt className="label-mono text-muted-foreground">{label}</dt>
              <dd className="font-mono text-foreground/85">{text}</dd>
            </div>
          ))}
        </dl>
        <figcaption className="mt-4 text-sm text-muted-foreground">
          {tr("Every real call gets a line like this in the table. Misses stay next to hits.")}
        </figcaption>
      </figure>
    </div>
  );
}

const RECEIPTS = 3;

/** Old links to sections of the single long page (#board, #finds…) move to that part's own page. */
const HASH_TO_PAGE = {
  board: "/calls/board",
  "already-called": "/calls/called",
  called: "/calls/called",
  results: "/calls/results",
  closest: "/calls/board",
  finds: "/calls/finds",
  proof: "/calls/record",
  how: "/calls/method",
  evidence: "/calls/method",
  method: "/calls/method",
  record: "/calls/record",
} as const;

function Calls() {
  const num = useNum();
  const tr = useT();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  const calls = data.calls as CallRow[];
  const navigate = useNavigate();
  useEffect(() => {
    const to = HASH_TO_PAGE[window.location.hash.slice(1) as keyof typeof HASH_TO_PAGE];
    if (to) void navigate({ to, replace: true });
  }, [navigate]);
  const repoLink = (fullName: string) => {
    const [owner = "", name = ""] = fullName.split("/");
    return { owner, name };
  };

  return (
    <CallsShell data={data} tab="calls">
      <section aria-labelledby="calls-heading">
        <h2
          id="calls-heading"
          className="display-md scroll-mt-[calc(var(--header-h)+5.375rem)] uppercase"
        >
          {tr("The calls")}
        </h2>
        {calls.length === 0 ? (
          <WarmingCalls since={data.since} nearest={data.nearest} />
        ) : (
          <>
            <TopCalls calls={calls} />
            <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
              <h3 className="display-sm uppercase">{tr("Newest calls")}</h3>
              <Link
                to="/calls/called"
                className="btn-line inline-flex min-h-11 items-center gap-1.5 md:min-h-9"
              >
                {calls.length === 1
                  ? tr("All calls")
                  : tr("All {n} calls", { n: num(calls.length) })}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <ol className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {calls.slice(0, RECEIPTS).map((c, i) => (
                <Receipt key={c.id} c={c} n={calls.length - i} />
              ))}
            </ol>
          </>
        )}
      </section>

      <section className="mt-16" aria-labelledby="calls-more">
        <h2 id="calls-more" className="label-mono text-muted-foreground">
          {tr("More on Called it")}
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <CallsNextCard
            to="/calls/called"
            label={tr("Track record")}
            title={tr("Already called")}
            text={tr("Every call so far, 25 a page, sorted the way you want.")}
          />
          <CallsNextCard
            to="/calls/results"
            label={tr("Every grade, side by side")}
            title={tr("Results")}
            text={tr("Every grade, and how each Call did since")}
          />
          <CallsNextCard
            to="/calls/board"
            label={tr("Next in line")}
            title={tr("Call board")}
            text={tr(
              "All {n} repos past warm-up, ranked by Early Signal, with how far each is from the line.",
              {
                n: num(data.scored),
              },
            )}
          />
          <CallsNextCard
            to="/calls/finds"
            label={tr("Discovery sweep")}
            title={tr("Sweep finds")}
            text={tr(
              "Every new repo the daily sweep found, with the time Omnivarus first read it.",
            )}
          />
          <CallsNextCard
            to="/calls/record"
            label={tr("Proof")}
            title={tr("Tamper-proof record")}
            text={tr(
              "A daily fingerprint of every call on GitHub, and a button to check it yourself.",
            )}
          />
          <CallsNextCard
            to="/calls/method"
            label={tr("Method")}
            title={tr("How it works")}
            text={tr(
              "The fixed rules for a call and a hit, and the early evidence behind the scores.",
            )}
          />
        </ul>
      </section>
    </CallsShell>
  );
}

/** The 5 best calls so far by progress toward the same +10% 7-day target. */
function TopCalls({ calls }: { calls: CallRow[] }) {
  const tr = useT();
  const num = useNum();
  const top = topCalls(calls, 5);
  if (top.length === 0) return null;
  return (
    <section aria-labelledby="top-calls-heading" className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="top-calls-heading" className="display-sm uppercase">
          {tr("Top {n} calls so far", { n: top.length })}
        </h3>
        <p className="label-mono text-muted-foreground">{tr("By progress to the 7-day target")}</p>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        {tr(
          "Every call has the same +{need}% target, so calls are ranked by how far along it they are, not by raw stars, which would always favour the biggest repo. A call still running uses its latest reading and can move until its grade; a graded call keeps its 7-day result. Reaching the target early is progress, not a hit: only the day-7 reading counts.",
          { need: HIT_7D * 100 },
        )}
      </p>
      <ol className="mt-4 grid gap-2">
        {top.map(({ c, n }, i) => {
          const [owner = "", name = ""] = c.full_name.split("/");
          const p = progress(c) ?? 0;
          const pct = pctGain(c) ?? 0;
          const due = dueAt(c);
          const graded = due === null;
          const outcome = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null);
          const bar = Math.round(Math.max(0, Math.min(1, p)) * 100);
          return (
            <li
              key={c.id}
              className={cn(
                "card row-tap grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 p-4 md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto]",
              )}
            >
              <span
                className={cn(
                  "num-display w-8 text-2xl",
                  graded && outcome === "hit" ? "text-signal" : "text-muted-foreground",
                )}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <p className="label-mono text-muted-foreground">
                  <Link
                    to="/calls/$n"
                    params={{ n: String(n) }}
                    className="row-above underline decoration-border underline-offset-4 hover:text-signal"
                  >
                    {tr("Call #{n}", { n })}
                  </Link>{" "}
                  · {day(c.called_at)}
                </p>
                <Link
                  to="/repo/$owner/$name"
                  params={{ owner, name }}
                  className="row-link mt-1 block truncate font-mono text-base hover:text-signal"
                >
                  <span className="text-muted-foreground">{owner}/</span>
                  {name}
                </Link>
              </div>
              <div className="col-span-2 min-w-0 md:col-span-1">
                <p className="flex items-baseline justify-between gap-3 font-mono text-sm tabular-nums">
                  <span>
                    {num(c.stars_at_call)} → {num(judgedStars(c) ?? c.stars_at_call)} ⭐
                  </span>
                  <span className={cn(pct >= HIT_7D ? "text-signal" : "text-muted-foreground")}>
                    {pct >= 0 ? "+" : ""}
                    {(pct * 100).toFixed(1)}%
                  </span>
                </p>
                <span
                  className="mt-2 block h-1.5 bg-border/60"
                  role="img"
                  aria-label={tr("{pct}% of the way to the 7-day target", {
                    pct: Math.round(p * 100),
                  })}
                >
                  <span
                    className={cn(
                      "block h-full",
                      p >= 1 && !graded
                        ? "bg-signal bar-tip"
                        : p >= 1
                          ? "bg-signal"
                          : "bg-foreground/60",
                    )}
                    style={{ width: `${Math.max(2, bar)}%` }}
                  />
                </span>
              </div>
              <span className="col-span-2 justify-self-start md:col-span-1 md:justify-self-end">
                {graded ? (
                  <span
                    className={cn("tag", outcome === "hit" ? "text-signal" : "text-destructive")}
                  >
                    {outcome === "hit" ? tr("7-day hit") : tr("7-day miss")}
                  </span>
                ) : (
                  <span
                    className={cn(
                      "tag max-w-full whitespace-normal",
                      p >= 1
                        ? "tip-dot border-signal/60 text-signal"
                        : "border-foreground text-foreground",
                    )}
                    title={
                      p >= 1
                        ? tr(
                            "Past the target before grade day. Counts as progress only: the grade is the day-7 reading, which can still fall below.",
                          )
                        : undefined
                    }
                  >
                    {p >= 1
                      ? tr("Above target · not graded yet")
                      : tr("Behind target · not graded yet")}
                  </span>
                )}
                {due !== null ? (
                  <span className="mt-1 block md:text-right">
                    <GradeCountdown due={due} />
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

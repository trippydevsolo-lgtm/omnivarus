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
  untilWarm,
} from "@/lib/early";
import { shareImage } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";
import { DAY, Outcome, Receipt, day, type CallRow } from "@/components/call-receipt";
import { formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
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
  loader: ({ context }) => context.queryClient.ensureQueryData(callsQuery),
  head: () => ({
    meta: [
      { title: "Called it — Omnivarus's public track record" },
      {
        name: "description",
        content:
          "Every time a repo's Early Signal crosses the line, Omnivarus logs a dated call and shows what happened 7 and 30 days later. Hits and misses both.",
      },
      { property: "og:title", content: "Called it — Omnivarus's public track record" },
      {
        property: "og:description",
        content:
          "Dated calls on open-source repos, with the outcome 7 and 30 days later. Hits and misses both.",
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
      <div className="border border-border/60 bg-surface p-6">
        <p className="label-mono text-signal">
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
                <span className="num text-5xl sm:text-6xl">{String(value).padStart(2, "0")}</span>
                <span className="label-mono text-muted-foreground">{unit}</span>
              </span>
            ))}
          </p>
        ) : left !== null ? (
          <p className="mt-3 font-display text-2xl font-bold uppercase">{tr("Calls are open")}</p>
        ) : (
          <p className="mt-3 num text-4xl">{day(first)}</p>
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
          className="label-mono mt-4 inline-flex items-center gap-1.5 text-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("See the repos closest to a call")}{" "}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <figure className="border border-dashed border-border p-6">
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

const RECEIPTS = 6;

/** Old links to sections of the single long page (#board, #finds…) move to that part's own page. */
const HASH_TO_PAGE = {
  board: "/calls/board",
  closest: "/calls/board",
  finds: "/calls/finds",
  proof: "/calls/record",
  how: "/calls/method",
  evidence: "/calls/method",
  method: "/calls/method",
  record: "/calls/record",
} as const;

function Calls() {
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
          className="scroll-mt-32 font-display text-2xl font-bold uppercase sm:text-3xl"
        >
          {tr("The calls")}
        </h2>
        {calls.length === 0 ? (
          <WarmingCalls since={data.since} nearest={data.nearest} />
        ) : (
          <>
            <ol className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {calls.slice(0, RECEIPTS).map((c, i) => (
                <Receipt key={c.id} c={c} n={calls.length - i} />
              ))}
            </ol>
            {calls.length > RECEIPTS ? (
              <div className={cn(T.wrap, "mt-8")}>
                <table className={T.table}>
                  <caption className="label-mono py-3 text-left text-muted-foreground">
                    {tr("Every call with its date, score and 7-day and 30-day results")}
                  </caption>
                  <thead className={T.head}>
                    <tr className={T.headRow}>
                      <th scope="col" className={T.th}>
                        {tr("Called")}
                      </th>
                      <th scope="col" className={T.th}>
                        {tr("Repository")}
                      </th>
                      <th scope="col" className={T.thNum}>
                        {tr("Score")}
                      </th>
                      <th scope="col" className={T.thNum}>
                        {tr("Stars at call")}
                      </th>
                      <th scope="col" className={T.thNum}>
                        {tr("7 days later")}
                      </th>
                      <th scope="col" className={T.thNum}>
                        {tr("30 days later")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {calls.map((c, i) => (
                      <tr key={c.id} className={T.row}>
                        <td
                          className={cn(T.td, "label-mono whitespace-nowrap text-muted-foreground")}
                        >
                          <Link
                            to="/calls/$n"
                            params={{ n: String(calls.length - i) }}
                            className="underline decoration-border underline-offset-4 hover:text-signal"
                            aria-label={tr("Open the receipt for Call #{n}", {
                              n: calls.length - i,
                            })}
                          >
                            #{calls.length - i} · {day(c.called_at)}
                          </Link>
                        </td>
                        <td className={cn(T.td, "max-w-[18rem]")}>
                          <Link
                            to="/repo/$owner/$name"
                            params={repoLink(c.full_name)}
                            className="block truncate font-mono hover:text-signal"
                          >
                            {c.full_name}
                          </Link>
                        </td>
                        <td className={T.tdNum}>{c.score}</td>
                        <td className={T.tdNum}>{formatCompact(c.stars_at_call)}</td>
                        <td className={cn(T.td, "text-right")}>
                          <Outcome
                            at={c.stars_at_call}
                            later={c.stars_7d}
                            checkedAt={c.checked_7d_at ?? null}
                            needed={HIT_7D}
                            calledAt={c.called_at}
                            afterDays={7}
                          />
                        </td>
                        <td className={cn(T.td, "text-right")}>
                          <Outcome
                            at={c.stars_at_call}
                            later={c.stars_30d}
                            checkedAt={c.checked_30d_at ?? null}
                            needed={HIT_30D}
                            calledAt={c.called_at}
                            afterDays={30}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        )}
      </section>

      <section className="mt-16" aria-labelledby="calls-more">
        <h2 id="calls-more" className="label-mono text-muted-foreground">
          {tr("More on Called it")}
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <CallsNextCard
            to="/calls/board"
            label={tr("Next in line")}
            title={tr("Call board")}
            text={tr(
              "All {n} repos past warm-up, ranked by Early Signal, with how far each is from the line.",
              {
                n: data.scored.toLocaleString("en-US"),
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

import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";

import {
  DocsLink,
  Breadcrumbs,
  PageHeader,
  Panel,
  StateBox,
  T,
  Tile,
  TileGrid,
} from "@/components/kit";
import { CallsProof } from "@/components/calls-proof";
import { RepoLine } from "@/components/repo-bits";
import {
  CALL_MIN_CONFIDENCE,
  CALL_THRESHOLD,
  HIT_30D,
  HIT_7D,
  WARMUP_DAYS,
  callOutcome,
} from "@/lib/early";
import { shareImage } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
export const Route = createFileRoute("/calls")({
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

const DAY = 86_400_000;
const day = (iso: string | number) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const growth = (from: number, to: number) => {
  const pct = from > 0 ? ((to - from) / from) * 100 : 0;
  return `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`;
};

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

/** "About 3 h" / "About 2 days": how far a repo is from its own 7 days of readings. */
function untilWarm(days: number): { n: number; unit: "h" | "days" } {
  const hours = Math.max(1, Math.ceil((WARMUP_DAYS - days) * 24));
  return hours < 48 ? { n: hours, unit: "h" } : { n: Math.round(hours / 24), unit: "days" };
}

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
        <a
          href="#closest"
          className="label-mono mt-4 inline-flex items-center gap-1.5 text-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("See the repos closest to a call")}{" "}
          <ArrowDown className="size-3.5" aria-hidden="true" />
        </a>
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

/** One outcome cell: the star count later with Hit or Miss, or the date the reading is due. */
function Outcome({
  at,
  later,
  needed,
  calledAt,
  afterDays,
}: {
  at: number;
  later: number | null;
  needed: number;
  calledAt: string;
  afterDays: number;
}) {
  const tr = useT();
  const result = callOutcome(at, later, needed);
  if (result === "pending" || later === null) {
    return (
      <span className="label-mono text-muted-foreground">
        {tr("Due")} {day(new Date(calledAt).getTime() + afterDays * DAY)}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <span className="font-mono tabular-nums">
        {formatCompact(later)} <span className="text-muted-foreground">({growth(at, later)})</span>
      </span>
      <span
        className={cn(
          "tag",
          result === "hit" ? "border-signal text-signal" : "border-border text-muted-foreground",
        )}
      >
        {result === "hit" ? tr("Hit") : tr("Miss")}
      </span>
    </span>
  );
}

function Calls() {
  const tr = useT();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
  const { calls } = data;
  const rate = (pick: (c: (typeof calls)[number]) => "hit" | "miss" | "pending") => {
    const done = calls.map(pick).filter((r) => r !== "pending");
    return done.length === 0
      ? null
      : {
          pct: Math.round((done.filter((r) => r === "hit").length / done.length) * 100),
          n: done.length,
        };
  };
  const rate7 = rate((c) => callOutcome(c.stars_at_call, c.stars_7d, HIT_7D));
  const rate30 = rate((c) => callOutcome(c.stars_at_call, c.stars_30d, HIT_30D));
  const firstAt = data.since ? new Date(data.since).getTime() + WARMUP_DAYS * DAY : null;
  const firstPossible = firstAt !== null && firstAt > Date.now() ? day(firstAt) : null;
  const next = data.nearest?.[0];
  const repoLink = (fullName: string) => {
    const [owner = "", name = ""] = fullName.split("/");
    return { owner, name };
  };

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-10 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Called it")}</span>
          </Breadcrumbs>
        }
        label={tr("Track record")}
        title={tr("Called it")}
        intro={tr(
          "Every time a repo's Early Signal crosses the line, Omnivarus logs a dated call here and records what happened 7 and 30 days later. Hits and misses both stay on the page.",
        )}
      />
      <DocsLink to="called-it" className="mt-4">
        {tr("How calls and hit rates work / what they don't prove")}
      </DocsLink>
      <a
        href="#proof"
        className="label-mono ml-4 mt-4 inline-flex min-h-6 items-center text-muted-foreground underline underline-offset-4 hover:text-signal"
      >
        {tr("Check that calls weren't edited")}
      </a>

      <TileGrid className="mt-10 grid-cols-2 md:grid-cols-4">
        <Tile
          label={tr("Calls made")}
          info="call"
          value={calls.length}
          pending={calls.length === 0}
          hint={
            calls.length > 0
              ? undefined
              : firstPossible
                ? tr("First possible {firstPossible}", { firstPossible })
                : next
                  ? untilWarm(next.early_days).unit === "h"
                    ? tr("Closest qualifies in about {n} h", { n: untilWarm(next.early_days).n })
                    : tr("Closest qualifies in about {n} days", {
                        n: untilWarm(next.early_days).n,
                      })
                  : tr("Waiting for a repo to cross the line")
          }
        />
        <Tile
          label={tr("7-day hit rate")}
          info="hitRate"
          value={rate7 ? `${rate7.pct}%` : null}
          pending={!rate7}
          hint={rate7 ? tr("Of {n} checked calls", { n: rate7.n }) : tr("Needs calls 7 days old")}
          tone="signal"
        />
        <Tile
          label={tr("30-day hit rate")}
          info="hitRate"
          value={rate30 ? `${rate30.pct}%` : null}
          pending={!rate30}
          hint={
            rate30 ? tr("Of {n} checked calls", { n: rate30.n }) : tr("Needs calls 30 days old")
          }
          tone="signal"
        />
        <Tile
          label={tr("Repos with a score")}
          value={data.scored.toLocaleString("en-US")}
          pending={data.scored === 0}
          info="early"
          hint={
            data.scored === 0
              ? tr("Needs {warmupDays} days of readings", { warmupDays: WARMUP_DAYS })
              : tr("Past warm-up")
          }
        />
      </TileGrid>

      <section className="mt-12" aria-labelledby="calls-heading">
        <h2 id="calls-heading" className="font-display text-2xl font-bold uppercase sm:text-3xl">
          {tr("The calls")}
        </h2>
        {calls.length === 0 ? (
          <WarmingCalls since={data.since} nearest={data.nearest} />
        ) : (
          <>
            <ul className="mt-6 grid grid-cols-1 gap-3 md:hidden">
              {calls.map((c) => (
                <li
                  key={c.id}
                  className="row-tap border border-border bg-background p-4 hover:border-signal/60"
                >
                  <p className="label-mono text-muted-foreground">
                    {tr("Called")} {day(c.called_at)} {tr("· score {score}", { score: c.score })}
                  </p>
                  <Link
                    to="/repo/$owner/$name"
                    params={repoLink(c.full_name)}
                    className="row-link mt-1 block break-words font-mono text-sm hover:text-signal"
                  >
                    {c.full_name}
                  </Link>
                  <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-border pt-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="label-mono text-muted-foreground">{tr("At call")}</dt>
                      <dd className="font-mono tabular-nums">
                        {tr("{stars_at_call} stars", {
                          stars_at_call: formatCompact(c.stars_at_call),
                        })}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="label-mono text-muted-foreground">{tr("7 days later")}</dt>
                      <dd>
                        <Outcome
                          at={c.stars_at_call}
                          later={c.stars_7d}
                          needed={HIT_7D}
                          calledAt={c.called_at}
                          afterDays={7}
                        />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="label-mono text-muted-foreground">{tr("30 days later")}</dt>
                      <dd>
                        <Outcome
                          at={c.stars_at_call}
                          later={c.stars_30d}
                          needed={HIT_30D}
                          calledAt={c.called_at}
                          afterDays={30}
                        />
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <div className={cn(T.wrap, "mt-6 hidden md:block")}>
              <table className={T.table}>
                <caption className="sr-only">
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
                  {calls.map((c) => (
                    <tr key={c.id} className={T.row}>
                      <td
                        className={cn(T.td, "label-mono whitespace-nowrap text-muted-foreground")}
                      >
                        {day(c.called_at)}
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
                          needed={HIT_7D}
                          calledAt={c.called_at}
                          afterDays={7}
                        />
                      </td>
                      <td className={cn(T.td, "text-right")}>
                        <Outcome
                          at={c.stars_at_call}
                          later={c.stars_30d}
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
          </>
        )}
      </section>

      <CallsProof rows={data.ledger} />

      <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2">
        <Panel
          title={tr("How a call is made")}
          info="call"
          note={tr(
            "The score is a signal, not advice. The rules are fixed in advance so a call can't be picked after the fact.",
          )}
        >
          <ol className="divide-y divide-border border border-border text-sm">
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
                <p className="label-mono text-signal">{title}</p>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
          <Link
            to="/docs"
            hash="early-signal"
            className="label-mono mt-4 inline-flex items-center gap-1.5 text-foreground underline underline-offset-4 hover:text-signal"
          >
            {tr("Read the full method")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Panel>

        <div id="closest" className="scroll-mt-24">
          <Panel
            title={tr("Closest to a call")}
            info="early"
            note={tr("Highest Early Signal among repos past warm-up.")}
          >
            {data.close.length === 0 ? (
              <StateBox kind="warming">
                {tr("Warming up — scores appear once repos have {WARMUP_DAYS} days of readings.", {
                  WARMUP_DAYS,
                })}
              </StateBox>
            ) : (
              <div className="border border-border">
                {data.close.map((r, i) => (
                  <RepoLine key={r.id} repo={r} rank={i + 1} />
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel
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
            <ul className="divide-y divide-border border border-border">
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
                        {ext.hn.points.toLocaleString("en-US")} {tr("HN points")}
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

        <Panel
          title={tr("Found by the discovery sweep")}
          note={tr("New repos already picking up stars, found once a day whatever their sector.")}
        >
          {data.discovered.length === 0 ? (
            <StateBox kind="warming">{tr("The first discovery sweep hasn't run yet.")}</StateBox>
          ) : (
            <div className="border border-border">
              {data.discovered.map((r) => (
                <RepoLine key={r.id} repo={r} />
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

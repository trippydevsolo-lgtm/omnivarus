import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";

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
import { CallBoard, type BoardSearch } from "@/components/call-board";
import { CallsProof } from "@/components/calls-proof";
import { RepoLine } from "@/components/repo-bits";
import {
  CALL_MIN_CONFIDENCE,
  CALL_THRESHOLD,
  HIT_30D,
  HIT_7D,
  WARMUP_DAYS,
  callOutcome,
  callProgress,
} from "@/lib/early";
import { shareImage } from "@/lib/feeds";
import { callBoardQuery, callsQuery } from "@/lib/radar.queries";
import { SweepFinds } from "@/components/sweep-finds";
import { formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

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
  /** Page of the sweep finds list. */
  fp: z.number().int().min(1).max(500).optional().catch(undefined),
});

const boardFrom = (s: z.infer<typeof searchSchema>): BoardSearch => ({
  page: s.page ?? 1,
  sector: s.sector ?? "",
  q: s.q ?? "",
  view: s.view ?? "all",
});

export const Route = createFileRoute("/calls")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => boardFrom(search),
  loader: async ({ context, deps }) => {
    // The board's page is fetched alongside so it is in the first HTML, but it never blocks the
    // track record: if it fails, the board loads in the browser instead.
    const [calls] = await Promise.all([
      context.queryClient.ensureQueryData(callsQuery),
      context.queryClient.prefetchQuery(callBoardQuery(deps)),
    ]);
    return calls;
  },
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

type CallRow = {
  id: number;
  full_name: string;
  called_at: string;
  score: number;
  stars_at_call: number;
  stars_7d: number | null;
  stars_30d: number | null;
  stars_now: number | null;
};

const daysUntil = (t: number, now: number) => Math.max(0, Math.ceil((t - now) / DAY));

/** One call as a receipt: what was stored at the call, how it's doing so far, and both grades. */
function Receipt({ c, n }: { c: CallRow; n: number }) {
  const tr = useT();
  const calledAt = new Date(c.called_at).getTime();
  const due7 = calledAt + 7 * DAY;
  const graded7 = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D) !== "pending";
  const progress = graded7 ? null : callProgress(c.stars_at_call, c.stars_now, HIT_7D);
  const left = daysUntil(due7, Date.now());
  const [owner = "", name = ""] = c.full_name.split("/");
  return (
    <li className="row-tap flex flex-col border border-border bg-background p-5 hover:border-signal/60">
      <div className="flex items-center justify-between gap-3">
        <p className="label-mono text-muted-foreground">
          {tr("Call #{n}", { n })} · {day(c.called_at)}
        </p>
        <span className="tag border-signal text-signal">
          {tr("Early {score}", { score: c.score })}
        </span>
      </div>
      <Link
        to="/repo/$owner/$name"
        params={{ owner, name }}
        className="row-link mt-3 block break-words font-mono text-lg hover:text-signal"
      >
        <span className="text-muted-foreground">{owner}/</span>
        {name}
      </Link>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Stars at call")}</dt>
          <dd className="num mt-1 text-2xl">{formatCompact(c.stars_at_call)}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Stars now")}</dt>
          <dd className="mt-1 flex items-baseline gap-2">
            <span className="num text-2xl">
              {c.stars_now === null ? "—" : formatCompact(c.stars_now)}
            </span>
            {c.stars_now !== null ? (
              <span className="font-mono text-xs text-muted-foreground">
                {growth(c.stars_at_call, c.stars_now)}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>
      {progress ? (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="label-mono text-muted-foreground">
              {tr("Toward the 7-day target (+{pct}%)", { pct: HIT_7D * 100 })}
            </p>
            <p className="label-mono text-foreground/85">{Math.round(progress.toTarget * 100)}%</p>
          </div>
          <span
            className="mt-2 block h-1.5 bg-border/60"
            role="img"
            aria-label={tr("{pct}% of the way to the 7-day target", {
              pct: Math.round(progress.toTarget * 100),
            })}
          >
            <span
              className={cn(
                "block h-full",
                progress.toTarget >= 1 ? "bg-signal" : "bg-foreground/60",
              )}
              style={{ width: `${Math.max(2, progress.toTarget * 100)}%` }}
            />
          </span>
          <p className="mt-2 text-xs text-muted-foreground">
            {left > 0
              ? tr("So far, not a grade. Graded on {d}, in {n} days.", { d: day(due7), n: left })
              : tr("So far, not a grade. Graded at the next reading.")}
          </p>
        </div>
      ) : null}
      <dl className="mt-auto grid grid-cols-1 gap-2 border-t border-border pt-4 text-sm [&:not(:first-child)]:mt-4">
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
  );
}

const RECEIPTS = 6;

function Calls() {
  const tr = useT();
  const { data } = useSuspenseQuery({ ...callsQuery, initialData: Route.useLoaderData() });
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
            fp: prev.fp,
          };
        },
        resetScroll: false,
        replace: true,
      }),
    [navigate],
  );
  const findsPage = Route.useSearch().fp ?? 1;
  const onFindsPage = useCallback(
    (p: number) =>
      void navigate({
        search: (prev) => ({ ...prev, fp: p === 1 ? undefined : p }),
        resetScroll: false,
        replace: true,
      }),
    [navigate],
  );
  const called = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of calls) if (!m.has(c.full_name)) m.set(c.full_name, c.called_at);
    return m;
  }, [calls]);
  const rate = (pick: (c: CallRow) => "hit" | "miss" | "pending") => {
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
  // The soonest grade still to come: a call's 7-day or 30-day reading that hasn't landed yet.
  const nextDue = calls
    .flatMap((c) => {
      const t = new Date(c.called_at).getTime();
      return [c.stars_7d === null ? t + 7 * DAY : null, c.stars_30d === null ? t + 30 * DAY : null];
    })
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b)[0];
  const repoLink = (fullName: string) => {
    const [owner = "", name = ""] = fullName.split("/");
    return { owner, name };
  };
  const sections = [
    ["calls-heading", tr("The calls")],
    ["board", tr("Call board")],
    ["proof", tr("Tamper-proof record")],
    ["how", tr("How a call is made")],
    ["evidence", tr("Early evidence")],
    ["finds", tr("Sweep finds")],
  ] as const;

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
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <DocsLink to="called-it">
          {tr("How calls and hit rates work / what they don't prove")}
        </DocsLink>
        <a
          href="#proof"
          className="label-mono inline-flex min-h-6 items-center text-muted-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("Check that calls weren't edited")}
        </a>
      </div>

      <TileGrid className="mt-10 grid-cols-2 md:grid-cols-4">
        <Tile
          label={tr("Calls made")}
          info="call"
          value={calls.length}
          pending={calls.length === 0}
          hint={
            calls.length > 0
              ? tr("{n} repos past warm-up", { n: data.scored.toLocaleString("en-US") })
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
          label={tr("Next result")}
          value={nextDue ? day(nextDue) : null}
          pending={!nextDue}
          hint={
            nextDue
              ? daysUntil(nextDue, Date.now()) > 0
                ? tr("In {n} days", { n: daysUntil(nextDue, Date.now()) })
                : tr("At the next reading")
              : tr("Comes 7 days after the first call")
          }
        />
      </TileGrid>

      <nav
        aria-label={tr("On this page")}
        className="sticky top-(--header-h) z-30 -mx-4 mt-10 border-y border-border bg-background/95 px-4 backdrop-blur-md sm:-mx-6 sm:px-6"
      >
        <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]">
          {sections.map(([id, label]) => (
            <li key={id} className="shrink-0">
              <a
                href={`#${id}`}
                className="label-mono inline-flex min-h-11 items-center px-3 text-muted-foreground hover:text-signal md:min-h-9"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section className="mt-10" aria-labelledby="calls-heading">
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
            ) : null}
          </>
        )}
      </section>

      <section id="board" className="mt-16 scroll-mt-32" aria-labelledby="board-heading">
        {/* Old links to #closest land here too */}
        <span id="closest" className="block scroll-mt-32" aria-hidden="true" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-mono text-signal">// {tr("Next in line")}</p>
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
        <div className="mt-6">
          <CallBoard search={search} onSearch={onSearch} called={called} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "Not a forecast. Scores move every hour, flagged and adult-content repos are left out, and community votes never change a score.",
          )}
        </p>
      </section>

      <CallsProof rows={data.ledger} />

      <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2">
        <div id="how" className="scroll-mt-32">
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
        </div>

        <div id="evidence" className="scroll-mt-32">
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
        </div>
      </div>

      <section id="finds" className="mt-16 scroll-mt-32" aria-labelledby="finds-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-mono text-signal">// {tr("Discovery sweep")}</p>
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
          <SweepFinds page={findsPage} onPage={onFindsPage} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "The found time is accurate to the hourly reading. Repos that are later flagged, made private or deleted drop out of the list.",
          )}
        </p>
      </section>
    </div>
  );
}

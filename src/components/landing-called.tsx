// Latest Calls on the home Early Signal chapter. Loads the stored track record only when near the screen.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { day, growth } from "@/components/call-receipt";
import { GradeCountdown } from "@/components/grade-countdown";
import { callLabel } from "@/components/landing-top";
import { DocsLink, StateBox } from "@/components/kit";
import { LazyInView } from "@/components/lazy-in-view";
import type { CallRow } from "@/components/call-receipt";
import { HIT_7D, rateText } from "@/lib/early";
import { callState, first30dGrade, gradedCalls, hitLine, openCalls } from "@/lib/landing-top";
import { cn } from "@/lib/utils";
import { callsQuery, namesQuery, type RepoLike } from "@/lib/radar.queries";
import { RepoHover } from "@/components/repo-bits";

import { useNum, useT, useI18n } from "@/i18n";

export type HitRecord = {
  calls: number;
  checked7: number;
  hits7: number;
  checked30: number;
  hits30: number;
};

/** The repo name on a Call card, with the same peek pop-up as the Top 5 once the repo's row is in. */
function RepoName({
  owner,
  name,
  repo,
}: {
  owner: string;
  name: string;
  repo?: RepoLike | undefined;
}) {
  const link = (
    <Link
      to="/repo/$owner/$name"
      params={{ owner, name }}
      className="row-link block break-all font-mono text-sm hover:text-signal"
    >
      <span className="text-muted-foreground">{owner}/</span>
      {name}
    </Link>
  );
  return repo ? <RepoHover repo={repo}>{link}</RepoHover> : link;
}

type Repos = Map<string, RepoLike>;
const key = (fullName: string) => fullName.toLowerCase();

function OpenCard({ c, n, repo }: { c: CallRow; n: number; repo?: RepoLike | undefined }) {
  const tr = useT();
  const { tag } = useI18n();
  const num = useNum();
  const [owner = "", name = ""] = c.full_name.split("/");
  const h = hitLine(c);
  return (
    <li className="card row-tap h-full" data-testid="open-call">
      {/* The tab's clip-path makes its own stacking context, so a link inside it sat under the
          card's row-link overlay and a tap on "Call #n" opened the dossier. The link wraps the tab. */}
      <Link
        to="/calls/$n"
        params={{ n: String(n) }}
        className="row-above flex h-6 w-fit items-start hover:text-foreground"
        aria-label={tr("Open the receipt for Call #{n}", { n })}
      >
        <span className="card-tab">{callLabel(tr, { n, state: "open" })}</span>
      </Link>
      <div className="flex flex-1 flex-col px-4 pt-3 pb-4">
        <RepoName owner={owner} name={name} repo={repo} />
        <p className="label-mono mt-1 text-muted-foreground">
          {day(c.called_at, tag)} · {tr("Stars at call")} {num(c.stars_at_call)}
        </p>
        <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3">
          <span>
            <span className="num-display text-xl">{h.now === null ? "—" : num(h.now)}</span>{" "}
            <span className="text-sm text-muted-foreground">
              {tr("of {line} stars", { line: num(h.line) })}
            </span>
          </span>
          {h.share !== null ? (
            <span className="label-mono text-foreground/85">{Math.round(h.share * 100)}%</span>
          ) : null}
        </p>
        <span
          className="mt-2 block h-1.5 track"
          role="img"
          aria-label={tr("{pct}% of the way to the 7-day target", {
            pct: Math.round((h.share ?? 0) * 100),
          })}
        >
          <span
            className={cn("block h-full", h.past ? "bg-signal bar-tip" : "bg-foreground/60")}
            style={{ width: `${Math.min(100, Math.max(2, (h.share ?? 0) * 100))}%` }}
          />
        </span>
        <p className="mt-2 mb-3 text-xs text-muted-foreground">
          {h.past
            ? tr("Above the hit line. Not a grade yet: it can still drop below by {d}.", {
                d: day(h.due, tag),
              })
            : tr("Hit line: +{pct}% by day 7.", { pct: HIT_7D * 100 })}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="label-mono text-muted-foreground">
            {tr("Due")} {day(h.due, tag)}
          </span>
          <GradeCountdown due={h.due} />
        </div>
      </div>
    </li>
  );
}

function GradedCard({ c, n, repo }: { c: CallRow; n: number; repo?: RepoLike | undefined }) {
  const tr = useT();
  const { tag } = useI18n();
  const num = useNum();
  const [owner = "", name = ""] = c.full_name.split("/");
  const state = callState(c);
  const gone = c.stars_7d === null;
  return (
    <li className="card row-tap h-full" data-testid="graded-call">
      {/* The tab's clip-path makes its own stacking context, so a link inside it sat under the
          card's row-link overlay and a tap on "Call #n" opened the dossier. The link wraps the tab. */}
      <Link
        to="/calls/$n"
        params={{ n: String(n) }}
        className="row-above flex h-6 w-fit items-start hover:text-foreground"
        aria-label={tr("Open the receipt for Call #{n}", { n })}
      >
        <span className="card-tab" data-tone={state === "hit" ? "signal" : "miss"}>
          {callLabel(tr, { n, state })}
        </span>
      </Link>
      <div className="flex flex-1 flex-col px-4 pt-3 pb-4">
        <RepoName owner={owner} name={name} repo={repo} />
        <p className="mt-3 mb-3 flex flex-wrap items-baseline gap-x-2">
          {gone ? (
            <span className="text-sm text-foreground">{tr("Repo gone")}</span>
          ) : (
            <>
              <span
                className={cn(
                  "num-display text-xl",
                  state === "hit" ? "text-signal" : "text-destructive",
                )}
              >
                {growth(c.stars_at_call, c.stars_7d ?? c.stars_at_call)}
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                {num(c.stars_at_call)} → {num(c.stars_7d ?? 0)}
              </span>
            </>
          )}
        </p>
        <p className="label-mono mt-auto border-t border-border pt-3 text-muted-foreground">
          {tr("Graded {d}", { d: day(c.checked_7d_at ?? c.called_at, tag) })}
        </p>
      </div>
    </li>
  );
}

/** Presentational Called it block: hit rate, open Calls against their hit line, latest results. */
export function CalledItView({
  record,
  warmupOver,
  firstCall,
  calls,
  error = false,
  loading = false,
  repos,
}: {
  record: HitRecord;
  warmupOver: boolean;
  firstCall: string | null;
  calls: CallRow[] | null;
  error?: boolean;
  loading?: boolean;
  /** Tracked rows for the Calls shown, keyed by lower-case full name, for the peek pop-up. */
  repos?: Repos | undefined;
}) {
  const tr = useT();
  const { tag } = useI18n();
  const num = useNum();
  const open = calls ? openCalls(calls) : [];
  const graded = calls ? gradedCalls(calls) : [];
  const first30 = calls && record.checked30 === 0 ? first30dGrade(calls) : null;
  const none = warmupOver
    ? tr("Calls are open: no repo has crossed the line yet")
    : firstCall
      ? tr("First call possible {firstCall}", { firstCall })
      : tr("First call possible after 7 days of readings");
  return (
    <div className="mt-6 min-w-0">
      <p className="label-mono text-muted-foreground">{tr("Called it")}</p>
      <div className="card mt-2">
        <span className="flex h-6 items-start">
          <span className="card-tab">{tr("Called it hit rate")}</span>
        </span>
        {record.calls === 0 ? (
          <p className="px-4 pt-3 pb-4 text-sm text-foreground/85">{none}</p>
        ) : (
          <dl className="card-stats px-4 pt-3 pb-4 text-sm">
            <div>
              <dt className="label-mono text-muted-foreground">
                {tr("7-day · {checked7} checked", { checked7: num(record.checked7) })}
              </dt>
              <dd className="num-display mt-1 text-2xl">
                {rateText(record.hits7, record.checked7, tr) ?? tr("Warming up")}
              </dd>
            </div>
            <div>
              <dt className="label-mono text-muted-foreground">
                {tr("30-day · {checked30} checked", { checked30: num(record.checked30) })}
              </dt>
              <dd className="mt-1">
                {record.checked30 > 0 ? (
                  <span className="num-display text-2xl">
                    {rateText(record.hits30, record.checked30, tr) ?? tr("Warming up")}
                  </span>
                ) : first30 !== null ? (
                  <span className="text-sm text-foreground/85">
                    {tr("First 30-day grade {d}", { d: day(first30, tag) })}
                  </span>
                ) : (
                  <span className="num-display text-2xl">{tr("Warming up")}</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="label-mono text-muted-foreground">{tr("Calls logged")}</dt>
              <dd className="num-display mt-1 text-2xl">{num(record.calls)}</dd>
            </div>
          </dl>
        )}
      </div>
      {error ? null : loading ? (
        <StateBox kind="loading" className="mt-3 p-3">
          {tr("Loading the latest Calls")}
        </StateBox>
      ) : open.length === 0 && graded.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{none}</p>
      ) : (
        <>
          {open.length > 0 ? (
            <>
              <p className="label-mono mt-6 text-muted-foreground">{tr("Open Calls")}</p>
              <ol className="mt-2 grid gap-3 sm:grid-cols-3">
                {open.map(({ c, n }) => (
                  <OpenCard key={c.id} c={c} n={n} repo={repos?.get(key(c.full_name))} />
                ))}
              </ol>
            </>
          ) : null}
          {graded.length > 0 ? (
            <>
              <p className="label-mono mt-6 text-muted-foreground">{tr("Latest results")}</p>
              <ol className="mt-2 grid gap-3 sm:grid-cols-3">
                {graded.map(({ c, n }) => (
                  <GradedCard key={c.id} c={c} n={n} repo={repos?.get(key(c.full_name))} />
                ))}
              </ol>
            </>
          ) : null}
        </>
      )}
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <Link
          to="/calls"
          className="label-mono inline-flex min-h-8 items-center text-signal hover:text-foreground"
        >
          {tr("Track record →")}
        </Link>
        <Link
          to="/calls/method"
          className="label-mono inline-flex min-h-8 items-center text-muted-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("How calls work")}
        </Link>
        <DocsLink to="called-it">{tr("How calls and hit rates work")}</DocsLink>
      </p>
    </div>
  );
}

function CalledItLoader({
  record,
  warmupOver,
  firstCall,
}: {
  record: HitRecord;
  warmupOver: boolean;
  firstCall: string | null;
}) {
  const q = useQuery(callsQuery);
  const calls = q.data?.calls ?? null;
  const shown = calls
    ? [...openCalls(calls), ...gradedCalls(calls)].map(({ c }) => c.full_name).sort()
    : [];
  const r = useQuery({ ...namesQuery(shown), enabled: shown.length > 0 });
  const repos: Repos = new Map((r.data ?? []).map((row) => [key(row.full_name), row]));
  return (
    <CalledItView
      record={record}
      warmupOver={warmupOver}
      firstCall={firstCall}
      calls={calls}
      error={q.isError}
      loading={q.isPending}
      repos={repos}
    />
  );
}

/** Latest Calls, read only when this block is near the screen. */
export function LandingCalledIt(props: {
  record: HitRecord;
  warmupOver: boolean;
  firstCall: string | null;
}) {
  return (
    <LazyInView fallback={<div className="mt-6 min-h-[10rem]" aria-hidden="true" />}>
      <CalledItLoader {...props} />
    </LazyInView>
  );
}

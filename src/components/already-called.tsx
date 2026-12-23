// Already called, on /calls/board: repos called in the last 30 days. They can't be called again
// yet, so they sit here instead of on the board and never count as candidates. Each row keeps the
// score at the call next to today's score, but only stars at the 7- and 30-day readings grade it.
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import {
  DAY,
  Outcome,
  daysUntil,
  day,
  growth,
  stars,
  type CallRow,
} from "@/components/call-receipt";
import { HIT_30D, HIT_7D, NO_REPEAT_DAYS, callOutcome, callProgress } from "@/lib/early";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

/** Calls still inside the no-repeat window, newest first, each with its Call number. */
export function recentCalls(calls: CallRow[], now: number) {
  return calls
    .map((c, i) => ({ c, n: calls.length - i }))
    .filter(({ c }) => new Date(c.called_at).getTime() + NO_REPEAT_DAYS * DAY > now);
}

function Row({ c, n, now }: { c: CallRow; n: number; now: number }) {
  const tr = useT();
  const [owner = "", name = ""] = c.full_name.split("/");
  const calledAt = new Date(c.called_at).getTime();
  const graded7 =
    callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null) !== "pending";
  const progress = graded7 ? null : callProgress(c.stars_at_call, c.stars_now, HIT_7D);
  const left = daysUntil(calledAt + 7 * DAY, now);
  const pct = progress ? Math.round(progress.toTarget * 100) : 0;
  return (
    <li className="grid grid-cols-1 gap-4 border border-border bg-background p-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] md:items-center">
      <div className="min-w-0">
        <p className="label-mono text-muted-foreground">
          <Link
            to="/calls/$n"
            params={{ n: String(n) }}
            className="underline decoration-border underline-offset-4 hover:text-signal"
          >
            {tr("Call #{n}", { n })}
          </Link>{" "}
          · {day(c.called_at)}
        </p>
        <Link
          to="/repo/$owner/$name"
          params={{ owner, name }}
          className="mt-1 inline-flex min-h-11 items-center break-all font-mono text-base hover:text-signal"
        >
          <span className="text-muted-foreground">{owner}/</span>
          {name}
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Score at call")}</dt>
          <dd className="num mt-1 text-xl text-signal">{c.score}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Score now")}</dt>
          <dd className="num mt-1 text-xl">{c.score_now ?? "—"}</dd>
        </div>
      </dl>
      <div className="min-w-0 text-sm">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-mono tabular-nums">
          <span>
            {stars(c.stars_at_call)} → {c.stars_now === null ? "—" : stars(c.stars_now)} ⭐
          </span>
          {c.stars_now !== null ? (
            <span className="text-xs text-muted-foreground">
              {growth(c.stars_at_call, c.stars_now)}
            </span>
          ) : null}
        </p>
        {progress ? (
          <>
            <span
              className="mt-2 block h-1.5 bg-border/60"
              role="img"
              aria-label={tr("{pct}% of the way to the 7-day target", { pct })}
            >
              <span
                className={cn(
                  "block h-full",
                  progress.toTarget >= 1 ? "bg-signal" : "bg-foreground/60",
                )}
                style={{ width: `${Math.max(2, pct)}%` }}
              />
            </span>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {left > 1
                ? tr("{pct}% toward +{need}% · graded in {n} days", {
                    pct,
                    need: HIT_7D * 100,
                    n: left,
                  })
                : left === 1
                  ? tr("{pct}% toward +{need}% · graded tomorrow", { pct, need: HIT_7D * 100 })
                  : calledAt + 7 * DAY > now
                    ? tr("{pct}% toward +{need}% · graded later today", { pct, need: HIT_7D * 100 })
                    : tr("{pct}% toward +{need}% · graded at the next reading", {
                        pct,
                        need: HIT_7D * 100,
                      })}
            </p>
          </>
        ) : (
          <dl className="mt-2 grid gap-1.5">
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
        )}
      </div>
      <Link
        to="/calls/$n"
        params={{ n: String(n) }}
        className="btn-line inline-flex min-h-11 items-center justify-center gap-1.5 self-start md:self-center"
        aria-label={tr("Open the receipt for Call #{n}", { n })}
      >
        {tr("Receipt")}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

export function AlreadyCalled({ calls, now }: { calls: CallRow[]; now: number }) {
  const tr = useT();
  const recent = recentCalls(calls, now);
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="already-called-heading" className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="already-called-heading" className="font-display text-lg font-bold uppercase">
          {tr("Already called")}
        </h3>
        <p className="label-mono text-muted-foreground">
          {recent.length === 1
            ? tr("1 repo, not counted on the board")
            : tr("{n} repos, not counted on the board", { n: recent.length })}
        </p>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        {tr(
          "Called in the last {days} days, so not called again yet. They sit here instead of on the board. A call is graded only on its stars 7 and 30 days later; today's score is shown for context and never changes the grade.",
          { days: NO_REPEAT_DAYS },
        )}
      </p>
      <ol className="mt-3 grid gap-2">
        {recent.map(({ c, n }) => (
          <Row key={c.id} c={c} n={n} now={now} />
        ))}
      </ol>
    </section>
  );
}

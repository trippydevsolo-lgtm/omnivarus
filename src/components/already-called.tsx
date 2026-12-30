// Already called (/calls/called): every Call as a row. Repos called in the last 30 days can't be
// called again yet, so they are not on the Call board and never count as candidates. Each row keeps
// the score at the call next to today's score, but only stars at the 7- and 30-day readings grade it.
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { DAY, TargetTag, dayTime, day, growth, type CallRow } from "@/components/call-receipt";
import { GradeCountdown } from "@/components/grade-countdown";
import { HIT_30D, HIT_7D, NO_REPEAT_DAYS, callOutcome, callProgress } from "@/lib/early";
import { coolingDown } from "@/lib/called-list";
import { cn } from "@/lib/utils";

import { useT, useNum } from "@/i18n";

/** Calls still inside the no-repeat window, newest first, each with its Call number. */
export function recentCalls(calls: CallRow[], now: number) {
  return calls
    .map((c, i) => ({ c, n: calls.length - i }))
    .filter(({ c }) => new Date(c.called_at).getTime() + NO_REPEAT_DAYS * DAY > now);
}

export function CalledRow({ c, n, now }: { c: CallRow; n: number; now: number }) {
  const tr = useT();
  const num = useNum();
  const [owner = "", name = ""] = c.full_name.split("/");
  const calledAt = new Date(c.called_at).getTime();
  const g7 = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null);
  const g30 = callOutcome(c.stars_at_call, c.stars_30d, HIT_30D, c.checked_30d_at ?? null);
  // Latest grade only: the full 7- and 30-day numbers live on Results and the receipt.
  const latest = g30 !== "pending" ? 30 : g7 !== "pending" ? 7 : null;
  const grade = latest === 30 ? g30 : g7;
  // The time of the star reading the grade used. A repo gone at its mark has no reading, so no time.
  const readAt =
    latest === 30
      ? c.stars_30d === null
        ? null
        : c.checked_30d_at
      : c.stars_7d === null
        ? null
        : c.checked_7d_at;
  const progress = latest === null ? callProgress(c.stars_at_call, c.stars_now, HIT_7D) : null;
  const pct = progress ? Math.round(progress.toTarget * 100) : 0;
  // After the 7-day grade, progress toward +25% by day 30, from the same start point.
  const p30 = latest === 7 ? callProgress(c.stars_at_call, c.stars_now, HIT_30D) : null;
  const pct30 = p30 ? Math.round(p30.toTarget * 100) : 0;
  return (
    <li className="panel grid grid-cols-1 gap-4 p-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] md:items-center">
      <div className="min-w-0">
        <p className="label-mono text-muted-foreground">
          <Link
            to="/calls/$n"
            params={{ n: String(n) }}
            className="underline decoration-border underline-offset-4 hover:text-signal"
          >
            {tr("Call #{n}", { n })}
          </Link>{" "}
          · {dayTime(c.called_at)}
          {coolingDown(c, now) ? (
            <>
              {" · "}
              {tr("callable again {date}", { date: day(calledAt + NO_REPEAT_DAYS * DAY) })}
            </>
          ) : null}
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
          <dd className="num-display mt-1 text-xl text-foreground">{c.score}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Score now")}</dt>
          <dd className="num-display mt-1 text-xl">{c.score_now ?? "—"}</dd>
        </div>
      </dl>
      <div className="min-w-0 text-sm">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-mono tabular-nums">
          <span>
            {num(c.stars_at_call)} → {c.stars_now === null ? "—" : num(c.stars_now)} ⭐
          </span>
          {c.stars_now !== null ? (
            <span className="text-xs text-muted-foreground">
              {growth(c.stars_at_call, c.stars_now)}
            </span>
          ) : null}
        </p>
        {latest !== null ? (
          <div className="mt-2 flex flex-col gap-1" data-testid="called-status">
            <span className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "tag",
                  grade === "hit"
                    ? "border-signal text-signal"
                    : "border-destructive text-destructive",
                )}
              >
                {grade === "hit" ? tr("Hit") : tr("Miss")}
              </span>
              <span className="label-mono text-muted-foreground">
                {latest === 30 ? tr("30 days later") : tr("7 days later")}
              </span>
            </span>
            {readAt ? (
              <span className="label-mono text-muted-foreground">
                {tr("Stars read {when}", { when: dayTime(readAt) })}
              </span>
            ) : null}
            {latest === 7 && p30 ? (
              <>
                <span
                  className="mt-1 block h-1.5 track"
                  role="img"
                  aria-label={tr("{pct}% of the way to the 30-day target", { pct: pct30 })}
                >
                  <span
                    className={cn(
                      "block h-full",
                      p30.toTarget >= 1 ? "bg-signal bar-tip" : "bg-foreground/60",
                    )}
                    style={{ width: `${Math.min(100, Math.max(2, pct30))}%` }}
                  />
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <TargetTag reached={p30.toTarget >= 1} />
                  <span className="text-xs text-muted-foreground">
                    {tr("{pct}% toward +{need}%", { pct: pct30, need: HIT_30D * 100 })}
                  </span>
                </span>
              </>
            ) : null}
            {latest === 7 ? (
              <GradeCountdown due={calledAt + 30 * DAY} start={calledAt + 7 * DAY} />
            ) : null}
          </div>
        ) : progress ? (
          <>
            <span
              className="mt-2 block h-1.5 track"
              role="img"
              aria-label={tr("{pct}% of the way to the 7-day target", { pct })}
            >
              <span
                className={cn(
                  "block h-full",
                  progress.toTarget >= 1 ? "bg-signal bar-tip" : "bg-foreground/60",
                )}
                style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
              />
            </span>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <TargetTag reached={progress.toTarget >= 1} />
              <p className="text-xs text-muted-foreground">
                {tr("{pct}% toward +{need}%", { pct, need: HIT_7D * 100 })}
              </p>
            </div>
            <GradeCountdown due={calledAt + 7 * DAY} />
          </>
        ) : (
          <GradeCountdown due={calledAt + 7 * DAY} />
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

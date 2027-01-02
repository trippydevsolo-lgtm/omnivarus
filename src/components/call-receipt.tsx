import { dateTag } from "@/i18n/date";
import { ArrowRight } from "lucide-react";
// One Call as a receipt: what was stored at the call, how it's doing so far, and both grades.
// Used on /calls and on each call's own page, /calls/<number>.
import { Link } from "@tanstack/react-router";

import { HIT_30D, HIT_7D, callOutcome, callProgress, nextGrade } from "@/lib/early";
import { cn } from "@/lib/utils";

import { GradeCountdown } from "@/components/grade-countdown";

import { useT, useNum, useI18n } from "@/i18n";

export const DAY = 86_400_000;
export const day = (iso: string | number, tag?: string) =>
  new Date(iso).toLocaleDateString(dateTag(tag), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export const growth = (from: number, to: number) => {
  const pct = from > 0 ? ((to - from) / from) * 100 : 0;
  return `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`;
};

/** One outcome cell: the star count later with Hit or Miss, or the date the reading is due. */
/** Date and time in UTC, e.g. "21 Dec 2026, 11:41 UTC": when a Call or a grade was recorded. */
export const dayTime = (iso: string | number, tag?: string) =>
  `${day(iso, tag)}, ${new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  })} UTC`;

export function Outcome({
  at,
  later,
  needed,
  calledAt,
  afterDays,
  checkedAt = null,
  stamp = false,
}: {
  at: number;
  later: number | null;
  needed: number;
  calledAt: string;
  afterDays: number;
  checkedAt?: string | null;
  /** Show the reading the grade used and the mark it was for (needs checkedAt). */
  stamp?: boolean;
}) {
  const tr = useT();
  const { tag } = useI18n();
  const num = useNum();
  const result = callOutcome(at, later, needed, checkedAt);
  if (result === "miss" && later === null) {
    return (
      <span className="inline-flex flex-wrap items-center justify-end gap-2">
        <span className="text-foreground">{tr("Repo gone")}</span>
        <span className="tag border-destructive text-destructive">{tr("Miss")}</span>
      </span>
    );
  }
  if (result === "pending" || later === null) {
    const t = new Date(calledAt).getTime();
    const due = t + afterDays * DAY;
    // The 30-day clock takes over once the 7-day mark has passed.
    const start = afterDays > 7 ? t + 7 * DAY : undefined;
    return (
      <span className="inline-flex flex-col items-end gap-1 text-right">
        <span className="label-mono text-muted-foreground">
          {tr("Due")} {day(due, tag)}
        </span>
        <GradeCountdown due={due} start={start} />
      </span>
    );
  }
  const graded = (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      <span className="font-mono tabular-nums">
        {num(later)} <span className="text-muted-foreground">({growth(at, later)})</span>
      </span>
      <span
        className={cn(
          "tag",
          result === "hit" ? "border-signal text-signal" : "border-destructive text-destructive",
        )}
      >
        {result === "hit" ? tr("Hit") : tr("Miss")}
      </span>
    </span>
  );
  if (!stamp || !checkedAt) return graded;
  return (
    <span className="inline-flex flex-col items-end gap-1 text-right">
      {graded}
      <span className="label-mono text-muted-foreground" data-testid="graded-at">
        {afterDays > 7
          ? tr("Day-30 reading {when}", { when: dayTime(checkedAt, tag) })
          : tr("Day-7 reading {when}", { when: dayTime(checkedAt, tag) })}
      </span>
      <span className="label-mono text-muted-foreground" data-testid="graded-mark">
        {tr("Mark {when}", { when: dayTime(new Date(calledAt).getTime() + afterDays * DAY, tag) })}
      </span>
    </span>
  );
}

/**
 * Where a running call stands against the line of its next grade. Ahead and behind get the same tag,
 * size and place: a miss in the making is shown as plainly as a win. Neither is a grade.
 */
export function TargetTag({ reached }: { reached: boolean }) {
  const tr = useT();
  return (
    <span
      className={cn(
        "tag max-w-full whitespace-normal",
        reached ? "tip-dot border-signal text-signal" : "border-foreground text-foreground",
      )}
    >
      {reached ? tr("Above target · not graded yet") : tr("Behind target")}
    </span>
  );
}

export type CallRow = {
  id: number;
  full_name: string;
  called_at: string;
  score: number;
  stars_at_call: number;
  stars_7d: number | null;
  stars_30d: number | null;
  /** Set when the grade was recorded; with no stars it means the repo was gone at the mark. */
  checked_7d_at?: string | null;
  checked_30d_at?: string | null;
  stars_now: number | null;
  /** When Stars now was read (the repo's latest hourly reading). */
  stars_now_at?: string | null;
  /** Today's Early Signal for the repo. Display only: a call is graded on stars, never on this. */
  score_now?: number | null;
};

/**
 * Whole UTC calendar days from `now` to `t`: a grade due on 28 Dec reads "in 5 days" all of 23 Dec,
 * the way a person counts, instead of jumping to 6 because a few hours are left over.
 */
export const daysUntil = (t: number, now: number) =>
  Math.max(0, Math.floor(t / DAY) - Math.floor(now / DAY));
/** Exact star count, en-US (feeds and tests). Pages use useNum() so the count follows the page language. */
export const stars = (n: number) => n.toLocaleString("en-US");

/** One call as a receipt: what was stored at the call, how it's doing so far, and both grades. */
export function Receipt({
  c,
  n,
  standalone = false,
}: {
  c: CallRow;
  n: number;
  /** On the call's own page: no link back to its own receipt. */
  standalone?: boolean;
}) {
  const tr = useT();
  const { tag } = useI18n();
  const num = useNum();
  // Progress toward whichever grade is still pending: +10% by day 7, then +25% by day 30.
  const next = nextGrade(c);
  const due = next?.due ?? 0;
  const progress = next ? callProgress(c.stars_at_call, c.stars_now, next.needed) : null;
  const left = daysUntil(due, Date.now());
  const [owner = "", name = ""] = c.full_name.split("/");
  const hit = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null) === "hit";
  return (
    <li className="card row-tap">
      <span className="flex h-6 items-start justify-between gap-2">
        <span className="card-tab" data-tone={hit ? "signal" : undefined}>
          {standalone ? (
            tr("Call #{n}", { n })
          ) : (
            <Link
              to="/calls/$n"
              params={{ n: String(n) }}
              className="row-above hover:text-foreground"
              aria-label={tr("Open the receipt for Call #{n}", { n })}
            >
              {tr("Call #{n}", { n })}
            </Link>
          )}
        </span>
      </span>
      <div className="flex flex-1 flex-col px-5 pt-3 pb-5">
        <p className="label-mono text-muted-foreground">{dayTime(c.called_at, tag)}</p>
        <Link
          to="/repo/$owner/$name"
          params={{ owner, name }}
          className="row-link mt-2 block break-words font-mono text-lg hover:text-signal"
        >
          <span className="text-muted-foreground">{owner}/</span>
          {name}
        </Link>
        <dl className="card-stats mt-4 border-t border-border pt-4 text-sm">
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Stars at call")}</dt>
            <dd className="num-display mt-1 text-2xl">{num(c.stars_at_call)}</dd>
          </div>
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Stars now")}</dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="num-display text-2xl">
                {c.stars_now === null ? "—" : num(c.stars_now)}
              </span>
              {c.stars_now !== null ? (
                <span className="font-mono text-xs text-muted-foreground">
                  {growth(c.stars_at_call, c.stars_now)}
                </span>
              ) : null}
            </dd>
            {c.stars_now !== null && c.stars_now_at ? (
              <dd className="label-mono mt-1 text-muted-foreground">
                {tr("Stars read {when}", { when: dayTime(c.stars_now_at, tag) })}
              </dd>
            ) : null}
          </div>
        </dl>
        {progress && next ? (
          <div className="mt-4" data-testid="call-progress">
            <div className="flex items-center justify-between gap-3">
              <p className="label-mono text-muted-foreground">
                {next.days === 7
                  ? tr("Toward the 7-day target (+{pct}%)", { pct: HIT_7D * 100 })
                  : tr("Toward the 30-day target (+{pct}%)", { pct: HIT_30D * 100 })}
              </p>
              <p className="label-mono text-foreground/85">
                {Math.round(progress.toTarget * 100)}%
              </p>
            </div>
            <span
              className="mt-2 block h-1.5 track"
              role="img"
              aria-label={
                next.days === 7
                  ? tr("{pct}% of the way to the 7-day target", {
                      pct: Math.round(progress.toTarget * 100),
                    })
                  : tr("{pct}% of the way to the 30-day target", {
                      pct: Math.round(progress.toTarget * 100),
                    })
              }
            >
              <span
                className={cn(
                  "block h-full",
                  progress.toTarget >= 1 ? "bg-signal bar-tip" : "bg-foreground/60",
                )}
                style={{ width: `${Math.min(100, Math.max(2, progress.toTarget * 100))}%` }}
              />
            </span>
            <div className="mt-2 flex flex-col items-start gap-2">
              <TargetTag reached={progress.toTarget >= 1} />
              <p className="text-xs text-muted-foreground">
                {progress.toTarget >= 1
                  ? tr(
                      "Target reached early. This is progress, not a hit: the grade is the reading on {d}, and it can still fall below the target before then.",
                      { d: day(due, tag) },
                    )
                  : left > 1
                    ? tr("So far, not a grade. Graded on {d}.", { d: day(due, tag) })
                    : left === 1
                      ? tr("So far, not a grade. Graded tomorrow, {d}.", { d: day(due, tag) })
                      : due > Date.now()
                        ? tr("So far, not a grade. Graded later today.")
                        : tr("So far, not a grade. Graded at the next reading.")}
              </p>
            </div>
          </div>
        ) : null}
        <dl className="mt-auto grid grid-cols-1 gap-2 border-t border-border pt-4 text-sm [&:not(:first-child)]:mt-4">
          <div className="flex items-center justify-between gap-3">
            <dt className="label-mono text-muted-foreground">{tr("7 days later")}</dt>
            <dd>
              <Outcome
                at={c.stars_at_call}
                later={c.stars_7d}
                checkedAt={c.checked_7d_at ?? null}
                stamp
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
                checkedAt={c.checked_30d_at ?? null}
                stamp
                needed={HIT_30D}
                calledAt={c.called_at}
                afterDays={30}
              />
            </dd>
          </div>
        </dl>
      </div>
      <span className="card-foot px-5 py-3">
        <span className="label-mono min-w-0 text-signal">
          {tr("Early {score}", { score: c.score })}
        </span>
        {standalone ? null : (
          <Link
            to="/calls/$n"
            params={{ n: String(n) }}
            className="btn-cut row-above min-h-11 md:min-h-8"
          >
            {tr("Open receipt and share")}
            <ArrowRight className="size-3" aria-hidden />
          </Link>
        )}
      </span>
    </li>
  );
}

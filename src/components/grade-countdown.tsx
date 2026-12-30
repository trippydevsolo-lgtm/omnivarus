// A live countdown to a Call's grade. The 7-day cell counts from the call itself; the 30-day cell
// starts counting once the 7-day mark has passed, so a receipt always has one clock running.
// Display only: the grade is written by the next scheduled tick (minutes after the mark) from the
// last stored reading at or before it, so at zero it says so instead of claiming a result. Renders nothing until mounted, so server and
// browser HTML agree.
import { useEffect, useState } from "react";

import { useT } from "@/i18n";

const DAY_MS = 86_400_000;

/** `ms` as HH:MM:SS, with whole hours past 24 kept in the hours (47:59:59). */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

/** Whole days left and the rest as HH:MM:SS: 6 days 4 h reads as [6, "04:00:00"]. */
export const split = (ms: number): [number, string] => {
  const left = Math.max(0, ms);
  const days = Math.floor(left / DAY_MS);
  return [days, clock(left - days * DAY_MS)];
};

export function GradeCountdown({
  due,
  start,
  now: fixedNow,
}: {
  due: number;
  /** When the clock starts showing. Leave out to show it all the way to the grade. */
  start?: number | undefined;
  now?: number;
}) {
  const tr = useT();
  const [now, setNow] = useState<number | null>(fixedNow ?? null);
  useEffect(() => {
    if (fixedNow !== undefined) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fixedNow]);
  if (now === null) return null;
  if (start !== undefined && now < start) return null;
  const left = due - now;
  if (left <= 0) {
    return (
      <span className="label-mono block text-signal" data-testid="grade-countdown">
        {tr("Mark reached, grading in a few minutes")}
      </span>
    );
  }
  const [days, rest] = split(left);
  return (
    <span className="label-mono block text-signal" data-testid="grade-countdown">
      {tr("Grades in")}{" "}
      <time
        role="timer"
        aria-live="off"
        className="tabular-nums"
        dateTime={new Date(due).toISOString()}
      >
        {days > 0 ? `${tr("{n}d", { n: days })} ${rest}` : rest}
      </time>
    </span>
  );
}

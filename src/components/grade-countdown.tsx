// A live countdown to a Call's grade, shown only in its last 48 hours. Display only: the grade is
// still written by the hourly job from the stored reading at the mark, so at zero it says so
// instead of claiming a result. Renders nothing until mounted, so server and browser HTML agree.
import { useEffect, useState } from "react";

import { useT } from "@/i18n";

/** How close a grade must be before the countdown shows. */
export const COUNTDOWN_WINDOW = 48 * 3_600_000;

/** `ms` as HH:MM:SS, with whole hours past 24 kept in the hours (47:59:59). */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

export function GradeCountdown({ due, now: fixedNow }: { due: number; now?: number }) {
  const tr = useT();
  const [now, setNow] = useState<number | null>(fixedNow ?? null);
  useEffect(() => {
    if (fixedNow !== undefined) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fixedNow]);
  if (now === null) return null;
  const left = due - now;
  if (left > COUNTDOWN_WINDOW) return null;
  if (left <= 0) {
    return (
      <span className="label-mono block text-signal" data-testid="grade-countdown">
        {tr("Grading at the next hourly reading")}
      </span>
    );
  }
  return (
    <span className="label-mono block text-signal" data-testid="grade-countdown">
      {tr("Grades in")}{" "}
      <time
        role="timer"
        aria-live="off"
        className="tabular-nums"
        dateTime={new Date(due).toISOString()}
      >
        {clock(left)}
      </time>
    </span>
  );
}

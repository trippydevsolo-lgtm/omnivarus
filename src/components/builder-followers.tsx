// Builder profile: GitHub follower counts saved on different days, oldest first. Display only.
import { Panel } from "@/components/kit";
import type { BuilderFollowers as Followers } from "@/lib/builder-followers";
import { cn } from "@/lib/utils";

import { useI18n, useNum, useT } from "@/i18n";

/** Most readings listed; older ones fold into a count. */
const FOLLOWERS_LIST_MAX = 10;

function dayLabel(day: string, tag: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(tag, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function signed(n: number, num: (n: number) => string) {
  return n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0";
}

export function BuilderFollowers({ history }: { history: Followers | null }) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  if (!history) return null;
  // Newest first in the list, so the latest readings stay visible when older ones fold away.
  const newest = [...history.readings].reverse();
  const shown = newest.slice(0, FOLLOWERS_LIST_MAX);
  const more = newest.length - shown.length;
  const pct =
    history.share === null
      ? null
      : `${history.share >= 0 ? "+" : "−"}${(Math.abs(history.share) * 100).toFixed(1)}%`;
  return (
    <Panel
      level={2}
      id="followers"
      title={tr("Followers over time")}
      note={tr(
        "GitHub follower counts Omnivarus saved on different days. A count is saved when we read commits on one of this builder's repos, so readings are uneven and some days have none. Followers can also drop, for example when accounts are deleted.",
      )}
      className="mt-12"
    >
      <div className="card" data-testid="builder-followers">
        <div className="p-4">
          <p className="num-display text-2xl tabular-nums">
            {signed(history.change, num)}
            {pct ? <span className="ml-2 text-base text-muted-foreground">{pct}</span> : null}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {tr("From {a} on {first} to {b} on {latest}, over {d} days.", {
              a: num(history.first.followers),
              first: dayLabel(history.first.day, tag),
              b: num(history.latest.followers),
              latest: dayLabel(history.latest.day, tag),
              d: num(history.spanDays),
            })}
          </p>
        </div>
        <ul className="divide-y divide-border border-t border-border text-sm">
          {shown.map((r) => (
            <li key={r.day} className="flex min-w-0 items-baseline gap-3 px-4 py-2 tabular-nums">
              <span className="min-w-0 flex-1 text-muted-foreground">{dayLabel(r.day, tag)}</span>
              <span>{num(r.followers)}</span>
              <span
                className={cn(
                  "w-16 shrink-0 text-right text-xs text-muted-foreground",
                  r.delta !== null && r.delta < 0 && "text-foreground",
                )}
              >
                {r.delta === null ? tr("First reading") : signed(r.delta, num)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {more > 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {more === 1
            ? tr("1 older reading not listed.")
            : tr("{n} older readings not listed.", { n: num(more) })}
        </p>
      ) : null}
    </Panel>
  );
}

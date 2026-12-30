// Builder profile: the Calls on this builder's repos, each linking to its receipt.
import { Link } from "@tanstack/react-router";

import { TargetTag, day } from "@/components/call-receipt";
import { Panel } from "@/components/kit";
import type { BuilderCall } from "@/lib/builder-calls";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

export function BuilderCalls({ calls }: { calls: BuilderCall[] }) {
  const tr = useT();
  if (calls.length === 0) return null;
  return (
    <Panel
      level={2}
      title={tr("Calls on their repos")}
      note={tr(
        "Every Call Omnivarus made on this builder's tracked repos, newest first. Open one for its receipt.",
      )}
      className="mt-12"
    >
      <ul className="panel" data-testid="builder-calls">
        {calls.map((c) => {
          const [owner = "", name = ""] = c.full_name.split("/");
          return (
            <li
              key={c.n}
              className="flex flex-col gap-2 border-b border-border p-3 last:border-b-0"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <Link
                  to="/calls/$n"
                  params={{ n: String(c.n) }}
                  className="inline-flex min-h-11 items-center font-mono text-sm underline decoration-border underline-offset-4 hover:text-signal"
                >
                  {tr("Call #{n}", { n: c.n })}
                </Link>
                <span className="label-mono text-muted-foreground">{day(c.called_at)}</span>
              </div>
              <Link
                to="/repo/$owner/$name"
                params={{ owner, name }}
                className="block max-w-full truncate py-3 font-mono text-sm text-muted-foreground hover:text-signal md:py-0"
              >
                {name}
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                {c.grade ? (
                  <>
                    <span
                      className={cn(
                        "tag",
                        c.grade === "hit"
                          ? "border-signal text-signal"
                          : "border-destructive text-destructive",
                      )}
                    >
                      {c.grade === "hit" ? tr("Hit") : tr("Miss")}
                    </span>
                    <span className="label-mono text-muted-foreground">
                      {c.latest === 30 ? tr("30 days later") : tr("7 days later")}
                    </span>
                  </>
                ) : c.aboveTarget !== null ? (
                  <TargetTag reached={c.aboveTarget} />
                ) : null}
                {c.nextDue !== null ? (
                  <span className="text-xs text-muted-foreground">
                    {c.latest === 7
                      ? tr("30-day grade due {date}", { date: day(c.nextDue) })
                      : tr("7-day grade due {date}", { date: day(c.nextDue) })}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

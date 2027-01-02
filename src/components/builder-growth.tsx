// Builder profile: stars gained per day over the last 7 days, from saved readings. Left out until
// at least 3 days are measured, so a builder Omnivarus only just started reading shows nothing.
import { Count } from "@/components/count";
import { Panel } from "@/components/kit";
import type { BuilderGrowth as Growth } from "@/lib/builder-growth";
import { cn } from "@/lib/utils";

import { useI18n, useNum, useT } from "@/i18n";

function dayLabel(day: string, tag: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(tag, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function BuilderGrowth({ growth }: { growth: Growth | null }) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  if (!growth?.show) return null;
  const max = Math.max(1, ...growth.days.map((d) => d.gained ?? 0));
  return (
    <Panel
      level={2}
      title={tr("Stars gained per day")}
      note={tr(
        "Last 7 days across this builder's tracked repos, from each repo's last saved reading of the day against the day before. Today runs to the latest reading.",
      )}
      className="mt-12"
    >
      <div className="card pb-4" data-testid="builder-growth">
        <span className="card-tab">{tr("Last 7 days")}</span>
        <div className="px-4 pt-3">
          <p className="num-display text-2xl tabular-nums">+{num(growth.total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {growth.measuredDays === growth.days.length
              ? tr("Stars gained over 7 days. Repos counted: {n}", { n: growth.repos })
              : tr("Stars gained on the {d} of 7 days with readings. Repos counted: {n}", {
                  d: growth.measuredDays,
                  n: growth.repos,
                })}
          </p>
          <ol className="mt-4 grid grid-cols-7 items-end gap-1.5">
            {growth.days.map((d) => {
              const label = d.today ? tr("Today") : dayLabel(d.day, tag);
              return (
                <li
                  key={d.day}
                  className="flex min-w-0 flex-col items-center gap-1"
                  aria-label={
                    d.gained === null
                      ? tr("{day}: no reading", { day: label })
                      : tr("{day}, stars gained: {n}", { day: label, n: num(d.gained) })
                  }
                >
                  <span
                    aria-hidden="true"
                    className="text-[11px] leading-none text-muted-foreground tabular-nums"
                  >
                    {d.gained === null ? "—" : <Count n={d.gained} />}
                  </span>
                  <span aria-hidden="true" className="flex h-24 w-full items-end">
                    {d.gained === null ? (
                      <span className="h-full w-full border border-dashed border-border" />
                    ) : (
                      <span
                        className={cn("w-full bg-foreground/70", d.today && "bg-foreground/35")}
                        style={{ height: `${Math.max(2, (d.gained / max) * 100)}%` }}
                      />
                    )}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-full text-center text-[11px] leading-tight break-words text-muted-foreground"
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          "Counted the same way as the sector charts. A dashed day had no readings to compare. A repo counts from its second day of readings, so newly tracked repos never show their existing stars as a gain, and lost stars don't cancel gains. It can differ a little from 7-day figures elsewhere on this page, which compare now against one reading about 7 days ago.",
        )}
      </p>
    </Panel>
  );
}

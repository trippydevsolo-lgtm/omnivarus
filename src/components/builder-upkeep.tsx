// Builder profile: are the tracked repos still being worked on? Last push per repo and archived
// repos, as GitHub reported them at the latest reading. Display only.
import { Panel } from "@/components/kit";
import type { Upkeep } from "@/lib/builder-upkeep";

import { useI18n, useNum, useT } from "@/i18n";

/** Most repos listed before the rest fold into a count, so a big portfolio stays short. */
const UPKEEP_LIST_MAX = 12;

function pushDate(iso: string, tag: string) {
  return new Date(iso).toLocaleDateString(tag, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function BuilderUpkeep({ upkeep }: { upkeep: Upkeep | null }) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  if (!upkeep) return null;
  const shown = upkeep.rows.slice(0, UPKEEP_LIST_MAX);
  const more = upkeep.rows.length - shown.length;
  const figures = [
    {
      label: tr("Pushed in the last 30 days"),
      value: tr("{a} of {b}", { a: num(upkeep.pushed30), b: num(upkeep.known) }),
    },
    {
      label: tr("Pushed in the last 90 days"),
      value: tr("{a} of {b}", { a: num(upkeep.pushed90), b: num(upkeep.known) }),
    },
    { label: tr("Archived"), value: num(upkeep.archived) },
  ];
  return (
    <Panel
      level={2}
      id="upkeep"
      title={tr("Upkeep")}
      note={tr(
        "When each tracked repo last had code pushed, as GitHub reported it at our latest reading. A push to any branch counts, including pushes by bots, so a recent push shows the repo is not abandoned, not that it is well maintained.",
      )}
      className="mt-12"
    >
      <div className="card mt-4" data-testid="builder-upkeep">
        <dl className="card-stats p-4">
          {figures.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="num-display mt-1 text-xl tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
        <ul className="divide-y divide-border border-t border-border text-sm">
          {shown.map((r) => (
            <li key={r.full_name} className="flex min-w-0 items-baseline gap-3 px-4 py-2">
              <span className="min-w-0 flex-1 break-all" title={r.full_name}>
                {r.full_name.split("/")[1] ?? r.full_name}
              </span>
              {r.archived ? (
                <span className="label-mono shrink-0 border border-border px-1.5 text-[11px] text-muted-foreground">
                  {tr("Archived")}
                </span>
              ) : null}
              <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {r.days === null || !r.pushed_at
                  ? tr("No push date")
                  : r.days === 0
                    ? tr("Pushed today")
                    : r.days === 1
                      ? tr("1 day ago · {date}", { date: pushDate(r.pushed_at, tag) })
                      : tr("{count} days ago · {date}", {
                          count: num(r.days),
                          date: pushDate(r.pushed_at, tag),
                        })}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {more > 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {more === 1
            ? tr("1 more repo, pushed longer ago, is in Repositories on the radar.")
            : tr("{n} more repos, pushed longer ago, are in Repositories on the radar.", {
                n: num(more),
              })}
        </p>
      ) : null}
    </Panel>
  );
}

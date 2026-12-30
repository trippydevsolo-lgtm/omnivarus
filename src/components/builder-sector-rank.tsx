// Builder profile: rank among builders in their main sector. Display only.
import { Link } from "@tanstack/react-router";

import { Count } from "@/components/count";
import { Panel } from "@/components/kit";
import { SectorChip } from "@/components/repo-bits";
import type { SectorRank } from "@/lib/builder-sector-rank";

import { useNum, useT } from "@/i18n";

export function BuilderSectorRank({ rank }: { rank: SectorRank | null }) {
  const tr = useT();
  const num = useNum();
  if (!rank) return null;
  return (
    <Panel
      level={2}
      id="sector-rank"
      title={tr("Rank in their main sector")}
      note={tr(
        "Main sector is where most of this builder's tracked repos are. Ranked against every builder with a tracked repo there, by stars summed across their repos in that sector. Ties share a rank. Only repos Omnivarus tracks count.",
      )}
      className="mt-12"
    >
      <div className="mt-4 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <Link
          to="/sector/$name"
          params={{ name: rank.sector }}
          className="inline-flex min-h-11 items-center hover:text-signal md:min-h-0"
        >
          <SectorChip sector={rank.sector} />
        </Link>
        <span className="text-xs text-muted-foreground">
          {rank.repos === 1
            ? tr("1 of their repos is here")
            : tr("{n} of their repos are here", { n: num(rank.repos) })}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="builder-sector-rank">
        <div className="panel min-w-0 p-4">
          <dt className="text-xs text-muted-foreground">{tr("By stars")}</dt>
          <dd className="num-display mt-1 text-2xl tabular-nums">
            {tr("#{rank} of {n}", { rank: num(rank.stars.rank), n: num(rank.builders) })}
          </dd>
          <dd className="mt-1 text-xs text-muted-foreground tabular-nums">
            <Count n={rank.stars.value} /> {tr("stars in this sector")}
          </dd>
        </div>
        <div className="panel min-w-0 p-4">
          <dt className="text-xs text-muted-foreground">{tr("By stars gained in 7 days")}</dt>
          {rank.gain ? (
            <>
              <dd className="num-display mt-1 text-2xl tabular-nums">
                {tr("#{rank} of {n}", { rank: num(rank.gain.rank), n: num(rank.gain.of) })}
              </dd>
              <dd className="mt-1 text-xs text-muted-foreground tabular-nums">
                {tr("+{n} stars, among builders with a measured 7-day reading", {
                  n: num(rank.gain.value),
                })}
              </dd>
            </>
          ) : (
            <dd className="mt-1 text-xs text-muted-foreground">
              {tr("No measured 7-day reading yet for their repos here.")}
            </dd>
          )}
        </div>
      </dl>
    </Panel>
  );
}

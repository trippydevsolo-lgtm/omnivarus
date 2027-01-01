import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Count } from "@/components/count";
import { CompareButton } from "@/components/compare-tray";
import {
  EarlyChip,
  Momentum,
  SectorChip,
  SignalBadge,
  Spark,
  Velocity,
  WatchButton,
  sameAsSector,
} from "@/components/repo-bits";
import { useT } from "@/i18n";
import { classifySignal } from "@/lib/signals";
import type { RepoLike } from "@/lib/radar.queries";

/**
 * The Screener's first row, in the spotlight: the owner's avatar, the name, what it is, its sector
 * and labels, the momentum it leads with and the figures behind it. The light behind it is one CSS
 * gradient (no image, no script), magenta only when the leader really is a Breakout. Display only.
 */
export function ScreenerSpotlight({ repo }: { repo: RepoLike }) {
  const tr = useT();
  const hot = classifySignal(repo) === "BREAKOUT";
  const tone = hot ? "hot" : "signal";
  return (
    <article className="card card-wide card-spot mt-8" data-tone={tone} data-testid="spotlight">
      <span className="spot-glow" aria-hidden="true" />
      <span className="relative flex h-6 items-start">
        <span className="card-tab" data-tone={tone}>
          {tr("Current signal leader")}
        </span>
      </span>
      <div className="relative grid grid-cols-1 gap-6 px-5 pt-5 pb-6 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="flex min-w-0 items-start gap-4 sm:gap-5">
          {repo.avatar_url ? (
            <span className="spot-avatar">
              <img
                src={`${repo.avatar_url}&s=160`}
                alt=""
                width={80}
                height={80}
                decoding="async"
                className="size-12 sm:size-20"
              />
            </span>
          ) : null}
          <div className="min-w-0">
            <Link
              to="/repo/$owner/$name"
              params={{ owner: repo.owner, name: repo.name }}
              className="display-md block break-words hover:text-signal"
            >
              <span className="text-muted-foreground">{repo.owner}/</span>
              <wbr />
              {repo.name}
            </Link>
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <SectorChip sector={repo.sector} />
              {repo.language && !sameAsSector(repo.language, repo.sector) ? (
                <span className="label-mono text-muted-foreground">{repo.language}</span>
              ) : null}
              <SignalBadge repo={repo} />
              <EarlyChip repo={repo} />
            </span>
            {repo.description ? (
              <p dir="auto" className="mt-3 line-clamp-2 max-w-2xl text-sm text-muted-foreground">
                {repo.description}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex min-w-0 items-end justify-between gap-4 md:block md:text-end">
          <div className="min-w-0">
            <p className="label-mono text-muted-foreground">{tr("Momentum")}</p>
            <p className="num-display spot-num text-4xl sm:text-6xl">
              <Momentum repo={repo} />
            </p>
          </div>
          <Spark
            points={repo.spark}
            hot={hot}
            className="h-8 w-24 min-w-0 shrink sm:h-10 sm:w-32 md:ms-auto md:mt-3"
          />
        </div>
      </div>
      <dl className="card-stats relative px-5 pb-5 sm:px-6">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Stars")}</dt>
          <dd className="mt-1 font-mono text-sm tabular-nums">
            <Count n={repo.stars} />
          </dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">24h</dt>
          <dd className="mt-1 text-sm">
            <Velocity value={repo.v24h} measured={repo.v24h_measured} estimate="hide" />
          </dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">7d</dt>
          <dd className="mt-1 text-sm">
            <Velocity value={repo.v7d} measured={repo.v7d_measured} estimate="hide" />
          </dd>
        </div>
        <div className="max-sm:hidden">
          <dt className="label-mono text-muted-foreground">{tr("Stars/day")}</dt>
          <dd className="mt-1 font-mono text-sm tabular-nums">
            <Count n={Number(repo.stars_per_day ?? 0)} />
          </dd>
        </div>
      </dl>
      <div className="card-foot relative px-5 py-3 sm:px-6">
        <span className="flex items-center gap-2">
          <WatchButton fullName={repo.full_name} withLabel />
          <CompareButton fullName={repo.full_name} withLabel />
        </span>
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          tabIndex={-1}
          className="btn-cut min-h-11 md:pointer-fine:min-h-9"
        >
          {tr("Open dossier")} <ArrowUpRight className="size-3" aria-hidden="true" />
          <span className="sr-only"> {repo.full_name}</span>
        </Link>
      </div>
    </article>
  );
}

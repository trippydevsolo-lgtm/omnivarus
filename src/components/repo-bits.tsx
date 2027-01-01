import { AdultTag } from "@/components/adult-gate";
import { Count } from "@/components/count";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { CompareButton } from "@/components/compare-tray";
import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck } from "lucide-react";
import type { CSSProperties } from "react";
import { toast } from "sonner";

import { useWatchlist } from "@/hooks/use-watchlist";
import type { RepoLike } from "@/lib/radar.queries";
import { sectorHue } from "@/lib/sectors";
import { earlyView } from "@/lib/early";
import {
  classifySignal,
  formatMomentum,
  formatVelocity,
  hasGrowthEvidence,
  licenseLabel,
} from "@/lib/signals";
import { isOwnRepo } from "@/lib/sector-heat";
import { cn } from "@/lib/utils";

import { useT, useTimeAgo, useNum } from "@/i18n";
import { msg } from "@/i18n/messages";
export const hueStyle = (sector: string) => ({ "--hue": sectorHue(sector) }) as CSSProperties;

export function BrandMark({ className }: { className?: string }) {
  // Trippy's Omnivarus logo (public/brand). Decorative: the name sits beside it.
  return (
    <img
      src="/brand/omnivarus-logo.webp"
      alt=""
      aria-hidden="true"
      width={64}
      height={64}
      decoding="async"
      className={cn("shrink-0 rounded-md object-cover", className)}
    />
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="label-mono text-muted-foreground">// {children}</p>;
}

const SIGNAL_STYLES = {
  BREAKOUT: "border-hot text-hot",
  CLIMBING: "border-signal text-signal",
  STEADY: "border-border text-muted-foreground",
  COOLING: "border-ice text-ice",
} as const;

export function SignalBadge({ repo, className }: { repo: RepoLike; className?: string }) {
  const tr = useT();
  // A flagged repo never carries a growth label.
  if (repo.flagged)
    return <span className={cn("tag border-warn text-warn", className)}>{tr("FLAGGED")}</span>;
  // No stars and no measured window: building stats must not read as Steady.
  if (!hasGrowthEvidence(repo))
    return (
      <span className={cn("tag border-border text-muted-foreground", className)}>
        {tr("warming up")}
      </span>
    );
  const label = classifySignal(repo);
  return <span className={cn("tag", SIGNAL_STYLES[label], className)}>{label}</span>;
}

/** Momentum as a list or card shows it: "warming" until the repo has growth evidence. */
export function Momentum({
  repo,
  className,
}: {
  repo: Pick<RepoLike, "stars" | "momentum" | "v1h_measured" | "v24h_measured" | "v7d_measured">;
  className?: string;
}) {
  const tr = useT();
  const text = formatMomentum(repo);
  if (text === null) {
    return (
      <span
        title={tr("Not measured yet: Omnivarus needs its own readings for this window")}
        className={cn("label-mono text-muted-foreground", className)}
      >
        {tr("warming")}
        <span className="sr-only"> {tr("up, not measured yet")}</span>
      </span>
    );
  }
  return <span className={cn("font-bold tabular-nums", className)}>{text}</span>;
}

/** estimate="hide" shows "warming" instead of a lifetime-rate estimate (used in the screener table). */
export function Velocity({
  value,
  measured,
  estimate = "show",
}: {
  value: number;
  measured: boolean;
  estimate?: "show" | "hide";
}) {
  const tr = useT();
  // An estimate of exactly zero only comes from a repo with no growth evidence yet.
  if (!measured && (estimate === "hide" || value === 0)) {
    return (
      <span
        title={tr("Not measured yet: Omnivarus needs its own readings for this window")}
        className="label-mono text-muted-foreground"
      >
        {tr("warming")}
        <span className="sr-only"> {tr("up, not measured yet")}</span>
      </span>
    );
  }
  return (
    <span
      title={
        measured ? tr("Measured from stored snapshots") : tr("Estimate from lifetime star rate")
      }
      className={cn(
        "font-mono tabular-nums",
        !measured
          ? "text-muted-foreground"
          : value > 0
            ? "text-signal"
            : value < 0
              ? "text-ice"
              : "text-foreground",
      )}
    >
      {formatVelocity(value, measured)}
      {measured ? null : <span className="sr-only"> {tr("(estimate)")}</span>}
    </span>
  );
}

export function SectorChip({ sector }: { sector: string }) {
  return (
    <span
      className="label-mono inline-flex items-center gap-1.5 text-muted-foreground"
      style={hueStyle(sector)}
    >
      <span className="hue-bg size-1.5 shrink-0" />
      {sector}
    </span>
  );
}

export function WatchButton({ fullName, withLabel }: { fullName: string; withLabel?: boolean }) {
  const tr = useT();
  const { list, toggle } = useWatchlist();
  const watched = list.includes(fullName);
  const Icon = watched ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      aria-pressed={watched}
      title={watched ? tr("Watching") : tr("Watch")}
      aria-label={
        watched
          ? tr("Stop watching {fullName}", { fullName })
          : tr("Watch {fullName}", { fullName })
      }
      onClick={() => {
        const added = toggle(fullName);
        toast(
          added ? tr("Watching {fullName}", { fullName }) : tr("Removed {fullName}", { fullName }),
        );
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 border px-2 py-1.5 transition-colors hover:border-signal hover:text-signal",
        withLabel ? "min-h-11 min-w-11 px-3" : "min-h-9 min-w-9",
        watched ? "border-signal text-signal" : "border-border text-muted-foreground",
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {withLabel ? (
        <span className="label-mono max-sm:sr-only">{watched ? tr("Watching") : tr("Watch")}</span>
      ) : null}
    </button>
  );
}

const DIRECTION = {
  rising: { icon: ArrowUpRight, text: "rising" },
  falling: { icon: ArrowDownRight, text: "falling" },
  steady: { icon: ArrowRight, text: "steady" },
  new: { icon: null, text: "first reading" },
} as const;

/** Early Signal score with its direction. Renders nothing while the repo is still warming up. */
export function EarlyChip({ repo, className }: { repo: RepoLike; className?: string }) {
  const tr = useT();
  const view = earlyView(repo);
  if (view.state !== "ready") return null;
  const d = DIRECTION[view.direction];
  return (
    <span
      className={cn(
        "label-mono inline-flex items-center gap-1",
        view.band === "Strong" ? "text-signal" : "text-foreground/80",
        className,
      )}
    >
      <span className="text-muted-foreground">{tr("Early")}</span> {view.score}
      {d.icon ? <d.icon className="size-3" aria-hidden="true" /> : null}
      <span className="sr-only">, {d.text}</span>
    </span>
  );
}

/** Tiny trend line from a row's recent star counts. Renders nothing until there are two readings. */
export function Spark({
  points,
  hot,
  className,
}: {
  points: number[] | undefined;
  hot?: boolean;
  className?: string;
}) {
  const num = useNum();
  const tr = useT();
  const pts = points ?? [];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const w = 64;
  const h = 20;
  if (pts.length < 2) return null;
  const span = max - min;
  const coords = pts.map(
    (v, i) =>
      `${((i / (pts.length - 1)) * w).toFixed(1)},${(span === 0 ? h / 2 : h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`,
  );
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-5 w-16 shrink-0", className)}
      role="img"
      aria-label={tr("Recent stars: {us} to {us2}", {
        us: num(min),
        us2: num(max),
      })}
    >
      <polyline
        points={coords.join(" ")}
        fill="none"
        className={hot ? "stroke-hot" : "stroke-signal"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Desktop hover (or keyboard focus) preview for a repo link: the stored list fields as a terminal
 * readout, no extra request. Hidden on touch screens, where the link simply opens the dossier.
 */
export function RepoHover({ repo, children }: { repo: RepoLike; children: React.ReactElement }) {
  const tr = useT();
  const num = useNum();
  const rows: [string, React.ReactNode][] = [
    ["stars", num(repo.stars)],
    ["forks", num(repo.forks)],
    ["24h", <Velocity value={repo.v24h} measured={repo.v24h_measured} estimate="hide" />],
    ["momentum", formatMomentum(repo) ?? "warming"],
    ["language", repo.language ?? "not stated"],
    ["license", licenseLabel(repo.license)],
    ["last push", repo.pushed_at ? repo.pushed_at.slice(0, 10) : "unknown"],
  ];
  return (
    <HoverCard openDelay={350} closeDelay={60}>
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent
        align="start"
        className="w-80 rounded-none border-signal/60 bg-background p-0 pointer-coarse:hidden"
      >
        <p className="truncate border-b border-border px-4 py-2 font-mono text-xs text-signal">
          $ peek {repo.owner}/{repo.name}
        </p>
        <div className="px-4 py-3">
          <p dir="auto" className="line-clamp-3 text-sm text-foreground/85">
            {repo.description ?? tr("No description on GitHub.")}
          </p>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-mono text-xs">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="truncate text-right tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {repo.topics && repo.topics.length > 0 ? (
            <p className="mt-3 truncate font-mono text-xs text-muted-foreground">
              {repo.topics
                .slice(0, 4)
                .map((t) => `#${t}`)
                .join(" ")}
            </p>
          ) : null}
        </div>
        <p className="label-mono border-t border-border px-4 py-2 text-muted-foreground">
          {tr("Click to open the dossier")}
        </p>
      </HoverCardContent>
    </HoverCard>
  );
}

/** One ranked repository line: used for top lists everywhere. Breakouts glow. */
/** Marks Omnivarus's own repo wherever it shows up, so the site never looks like it grades itself unmarked. */
export function OursTag({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  if (!isOwnRepo(owner, name)) return null;
  return (
    <span
      className="tag shrink-0 border-border text-muted-foreground"
      title={tr("This is Omnivarus's own repo")}
    >
      {tr("ours")}
    </span>
  );
}

export function RepoLine({
  repo,
  rank,
  tag,
}: {
  repo: RepoLike;
  rank?: number;
  /** A small mark after the name, such as a builder profile's New repo tag. */
  tag?: React.ReactNode;
}) {
  const hot = classifySignal(repo) === "BREAKOUT";
  return (
    <div
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0",
        hot && "hot-row",
      )}
    >
      {rank !== undefined ? (
        <span className="num-display w-7 text-lg text-muted-foreground">
          {String(rank).padStart(2, "0")}
        </span>
      ) : (
        <span />
      )}
      <RepoHover repo={repo}>
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className="group min-w-0"
        >
          {/* Wraps so a tag drops below a short name on phones instead of cutting it to "dar…". */}
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {repo.avatar_url ? (
              <img
                src={`${repo.avatar_url}&s=48`}
                alt=""
                width={20}
                height={20}
                loading="lazy"
                className="avatar size-5 shrink-0"
              />
            ) : null}
            <span className="truncate font-mono text-sm group-hover:text-signal">
              <span className="text-muted-foreground max-sm:sr-only">{repo.owner}/</span>
              {repo.name}
            </span>
            <OursTag owner={repo.owner} name={repo.name} />
            <AdultTag repo={repo} />
            {tag}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <SectorChip sector={repo.sector} />
            <span className="label-mono text-muted-foreground">
              ★ <Count n={repo.stars} />
            </span>
            <EarlyChip repo={repo} />
          </span>
        </Link>
      </RepoHover>
      <span className="hidden min-[26rem]:block">
        <Spark points={repo.spark} hot={hot} />
      </span>
      <span className="flex flex-col items-end gap-1">
        <Momentum repo={repo} className="text-base" />
        <SignalBadge repo={repo} />
      </span>
    </div>
  );
}

/** True when the language label would only repeat the sector name (e.g. "Python" in sector "Python"). */
export const sameAsSector = (language: string | null | undefined, sector: string) =>
  !!language && language.trim().toLowerCase() === sector.trim().toLowerCase();

/** A repository as a card: phones, and the screener's grid view. */
export function RepoCard({
  repo,
  rank,
  description,
  hideEstimates,
  footer,
  sort,
}: {
  repo: RepoLike;
  rank?: number;
  description?: boolean;
  hideEstimates?: boolean;
  /** Extra line under the description, such as the Screener's watch and signal totals. */
  footer?: React.ReactNode;
  /** The list's active sort (Screener). The middle stat shows the number the list is sorted by. */
  sort?: string | undefined;
}) {
  const tr = useT();
  const ago = useTimeAgo();
  const hot = classifySignal(repo) === "BREAKOUT";
  const mid = sortStat(repo, sort, hideEstimates, ago);
  const statLabel = (on: boolean) => cn("label-mono", on ? "text-signal" : "text-muted-foreground");
  return (
    <article className="card row-tap h-full">
      {rank !== undefined ? (
        <span className="flex h-6 items-start">
          {/* Magenta only when the repo really is a Breakout, as everywhere else. */}
          <span className="card-tab num" data-tone={hot ? "hot" : undefined}>
            #{String(rank).padStart(2, "0")}
          </span>
        </span>
      ) : null}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4",
          rank !== undefined ? "pt-3" : "pt-4",
        )}
      >
        <RepoHover repo={repo}>
          <Link
            to="/repo/$owner/$name"
            params={{ owner: repo.owner, name: repo.name }}
            className="group min-w-0"
          >
            <span className="flex min-w-0 items-center gap-2">
              {repo.avatar_url ? (
                <img
                  src={`${repo.avatar_url}&s=48`}
                  alt=""
                  width={20}
                  height={20}
                  loading="lazy"
                  className="avatar size-5 shrink-0"
                />
              ) : null}
              <span className="truncate font-mono text-sm group-hover:text-signal">
                <span className="text-muted-foreground max-sm:sr-only">{repo.owner}/</span>
                {repo.name}
              </span>
            </span>
            <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <SectorChip sector={repo.sector} />
              {repo.language && !sameAsSector(repo.language, repo.sector) ? (
                <span className="label-mono text-muted-foreground">{repo.language}</span>
              ) : null}
              <SignalBadge repo={repo} />
              <EarlyChip repo={repo} />
            </span>
          </Link>
        </RepoHover>
        <span className="flex shrink-0 flex-col gap-1.5">
          <WatchButton fullName={repo.full_name} />
          <CompareButton fullName={repo.full_name} />
        </span>
      </div>
      {description && repo.description ? (
        <p dir="auto" className="mt-3 line-clamp-2 px-4 text-sm text-muted-foreground">
          {repo.description}
        </p>
      ) : null}
      {footer ? <div className="mt-3 px-4">{footer}</div> : null}
      <dl className="card-stats mt-auto px-4 pt-4 pb-4">
        <div>
          <dt className={statLabel(sort === "stars")}>{tr("Stars")}</dt>
          <dd className="mt-1 font-mono text-sm tabular-nums">
            <Count n={repo.stars} />
          </dd>
        </div>
        <div>
          <dt className={statLabel(mid.active)}>
            {mid.label === "24h" || mid.label === "1h" || mid.label === "7d"
              ? mid.label
              : tr(mid.label)}
          </dt>
          <dd className="mt-1 text-sm">{mid.value}</dd>
        </div>
        <div>
          <dt className={statLabel(sort === "momentum")}>{tr("Momentum")}</dt>
          <dd className="mt-1 text-sm">
            <Momentum repo={repo} />
          </dd>
        </div>
      </dl>
      <div className="card-foot px-4 py-3">
        <Spark points={repo.spark} hot={hot} />
        {/* The name above is the card's link for keyboards and screen readers; this is a bigger
            target for a mouse or a thumb, so it stays out of the tab order. */}
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          tabIndex={-1}
          className="btn-cut min-h-11 md:pointer-fine:min-h-9"
        >
          {tr("Open")} <ArrowUpRight className="size-3" aria-hidden="true" />
          <span className="sr-only"> {repo.full_name}</span>
        </Link>
      </div>
    </article>
  );
}

/**
 * The card's middle stat: the number the list is sorted by when it isn't already on the card
 * (Stars and Momentum always are), otherwise 24h. Display only; it changes no ranking.
 */
function sortStat(
  repo: RepoLike,
  sort: string | undefined,
  hideEstimates: boolean | undefined,
  ago: (iso: string | null, now: number) => string,
): { label: string; value: React.ReactNode; active: boolean } {
  const estimate = hideEstimates ? "hide" : "show";
  switch (sort) {
    case "forks":
      return {
        label: msg("Forks"),
        value: (
          <span className="font-mono tabular-nums">
            <Count n={repo.forks} />
          </span>
        ),
        active: true,
      };
    case "v1h":
      return {
        label: "1h",
        value: <Velocity value={repo.v1h} measured={repo.v1h_measured} estimate={estimate} />,
        active: true,
      };
    case "v7d":
      return {
        label: "7d",
        value: <Velocity value={repo.v7d} measured={repo.v7d_measured} estimate={estimate} />,
        active: true,
      };
    case "stars_per_day":
      return {
        label: msg("Stars/day"),
        value: (
          <span className="font-mono tabular-nums">
            <Count n={Number(repo.stars_per_day ?? 0)} />
          </span>
        ),
        active: true,
      };
    case "repo_created_at":
      return {
        label: msg("Created"),
        value: (
          <span className="font-mono tabular-nums">
            {repo.repo_created_at ? ago(repo.repo_created_at, Date.now()) : "—"}
          </span>
        ),
        active: true,
      };
    default:
      return {
        label: "24h",
        value: <Velocity value={repo.v24h} measured={repo.v24h_measured} estimate={estimate} />,
        active: sort === "v24h",
      };
  }
}

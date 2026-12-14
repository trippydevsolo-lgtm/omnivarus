import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck } from "lucide-react";
import type { CSSProperties } from "react";
import { toast } from "sonner";

import { useWatchlist } from "@/hooks/use-watchlist";
import type { RepoRow } from "@/lib/radar.queries";
import { sectorHue } from "@/lib/sectors";
import { classifySignal, formatCompact, formatVelocity } from "@/lib/signals";
import { cn } from "@/lib/utils";

export const hueStyle = (sector: string) => ({ "--hue": sectorHue(sector) }) as CSSProperties;

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" strokeWidth="3" opacity=".35" />
      <circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" strokeWidth="3" opacity=".7" />
      <path d="M32 32 L56 19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx="44" cy="43" r="6" className="fill-hot" />
    </svg>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="label-mono text-signal">// {children}</p>;
}

const SIGNAL_STYLES = {
  BREAKOUT: "border-hot text-hot",
  CLIMBING: "border-signal text-signal",
  STEADY: "border-border text-muted-foreground",
  COOLING: "border-ice text-ice",
} as const;

export function SignalBadge({ repo, className }: { repo: RepoRow; className?: string }) {
  const label = classifySignal(repo);
  return (
    <span className={cn("label-mono inline-block border px-1.5 py-0.5", SIGNAL_STYLES[label], className)}>
      {label}
    </span>
  );
}

export function Velocity({ value, measured }: { value: number; measured: boolean }) {
  return (
    <span
      title={measured ? "Measured from stored snapshots" : "Estimate from lifetime star rate"}
      className={cn(
        "font-mono tabular-nums",
        !measured ? "text-muted-foreground" : value > 0 ? "text-signal" : value < 0 ? "text-ice" : "text-foreground",
      )}
    >
      {formatVelocity(value, measured)}
    </span>
  );
}

export function SectorChip({ sector }: { sector: string }) {
  return (
    <span className="label-mono inline-flex items-center gap-1.5 text-muted-foreground" style={hueStyle(sector)}>
      <span className="hue-bg size-1.5 shrink-0" />
      {sector}
    </span>
  );
}

export function WatchButton({ fullName, withLabel }: { fullName: string; withLabel?: boolean }) {
  const { list, toggle } = useWatchlist();
  const watched = list.includes(fullName);
  const Icon = watched ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      aria-pressed={watched}
      aria-label={watched ? `Stop watching ${fullName}` : `Watch ${fullName}`}
      onClick={() => {
        const added = toggle(fullName);
        toast(added ? `Watching ${fullName}` : `Removed ${fullName}`);
      }}
      className={cn(
        "inline-flex shrink-0 items-center gap-2 border px-2 py-1.5 transition-colors hover:border-signal hover:text-signal",
        watched ? "border-signal text-signal" : "border-border text-muted-foreground",
      )}
    >
      <Icon className="size-4" />
      {withLabel ? <span className="label-mono">{watched ? "Watching" : "Watch"}</span> : null}
    </button>
  );
}

/** One ranked repository line: used for top lists on the home page and the watchlist. */
export function RepoLine({ repo, rank }: { repo: RepoRow; rank?: number }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
      {rank !== undefined ? (
        <span className="font-display text-lg text-muted-foreground tabular-nums">
          {String(rank).padStart(2, "0")}
        </span>
      ) : (
        <span />
      )}
      <Link
        to="/repo/$owner/$name"
        params={{ owner: repo.owner, name: repo.name }}
        className="group min-w-0"
      >
        <span className="flex min-w-0 items-center gap-2">
          {repo.avatar_url ? (
            <img src={`${repo.avatar_url}&s=48`} alt="" width={20} height={20} loading="lazy" className="size-5 shrink-0" />
          ) : null}
          <span className="truncate font-mono text-sm group-hover:text-signal">
            <span className="text-muted-foreground">{repo.owner}/</span>
            {repo.name}
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <SectorChip sector={repo.sector} />
          <span className="label-mono text-muted-foreground">★ {formatCompact(repo.stars)}</span>
        </span>
      </Link>
      <span className="flex flex-col items-end gap-1">
        <span className="font-display text-base tabular-nums text-foreground">{repo.momentum.toFixed(1)}</span>
        <SignalBadge repo={repo} />
      </span>
    </div>
  );
}

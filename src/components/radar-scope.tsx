import { Link } from "@tanstack/react-router";
import { Count } from "@/components/count";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  GitCompareArrows,
  List,
  Pause,
  Play,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";

import { Tile, TileGrid } from "@/components/kit";
import {
  EarlyChip,
  SectorChip,
  Momentum,
  SignalBadge,
  Spark,
  Velocity,
  WatchButton,
} from "@/components/repo-bits";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { RepoLike as RepoRow } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { classifySignal, formatMomentum } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
// Each group has its own dot colour, shown on its filter chip, so the chips double as the colour key.
// 28 sector hues were too close to tell apart (1 Jan 2027 landing review). No red (Calls Miss) or
// magenta (Breakout / Q-Day).
const GROUPS: { label: string; sectors: string[] | null; hue?: number }[] = [
  { label: msg("All"), sectors: null },
  { label: "AI", hue: 95, sectors: ["AI & Agents", "Coding Agents", "LLMs", "Data & Analytics"] },
  {
    label: msg("Languages"),
    hue: 200,
    sectors: ["Rust", "Go", "Python", "TypeScript", "Systems", "Formal Methods"],
  },
  {
    label: msg("Web"),
    hue: 150,
    sectors: [
      "Frontend",
      "Frameworks",
      "Mobile",
      "Desktop Apps",
      "DevTools",
      "Creative Coding",
      "GameDev",
    ],
  },
  {
    label: msg("Infra"),
    hue: 250,
    sectors: [
      "Cloud & Infra",
      "DevOps",
      "Observability",
      "Databases",
      "Self-hosted",
      "Networking & VPN",
    ],
  },
  {
    label: msg("Security"),
    hue: 285,
    sectors: ["Cybersecurity", "Web3", "Supply Chain", "AppSec & Scanners", "Identity & Crypto"],
  },
];

/** The dot colour of a sector: the colour of the filter group it belongs to. */
function groupHue(sector: string): number {
  return GROUPS.find((g) => g.sectors?.includes(sector))?.hue ?? 152;
}

// Blips closer than this (in % of the scope) share one tap target, so a tap opens a chooser instead.
const CROWD = 7;

// Stable 0..1 value from a repository id, so a blip keeps its spot between sweeps.
const jitter = (id: number) => ((id * 2654435761) % 1000) / 1000;

export function RadarScope({ repos }: { repos: RepoRow[] }) {
  const tr = useT();
  const [group, setGroup] = useState(0);
  const [frozen, setFrozen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [hotspot, setHotspot] = useState<number[] | null>(null);

  const blips = useMemo(() => {
    const allowed = GROUPS[group]?.sectors ?? null;
    const list = repos.filter((r) => !allowed || allowed.includes(r.sector)).slice(0, 36);
    return list.map((repo, i) => {
      const slot = Math.max(0, SECTOR_NAMES.indexOf(repo.sector));
      const angle = ((slot + jitter(repo.id)) / SECTOR_NAMES.length) * Math.PI * 2;
      const radius = 9 + (list.length > 1 ? i / (list.length - 1) : 0) * 37;
      return {
        repo,
        rank: i + 1,
        left: 50 + Math.sin(angle) * radius,
        top: 50 - Math.cos(angle) * radius,
      };
    });
  }, [repos, group]);

  const openIndex = blips.findIndex((b) => b.repo.id === openId);
  const current = blips[openIndex];
  const step = (by: number) => {
    const next = blips[(openIndex + by + blips.length) % blips.length];
    if (next) setOpenId(next.repo.id);
  };
  // A dot standing alone opens its summary; dots crowded together open a list to choose from.
  const pick = (id: number) => {
    const me = blips.find((b) => b.repo.id === id);
    const near = me
      ? blips.filter((b) => Math.hypot(b.left - me.left, b.top - me.top) < CROWD)
      : [];
    if (near.length > 1) setHotspot(near.map((b) => b.repo.id));
    else setOpenId(id);
  };
  const crowd = hotspot ? blips.filter((b) => hotspot.includes(b.repo.id)) : [];
  const toggle = "label-mono inline-flex min-h-9 items-center gap-1.5 border px-2.5 py-1.5";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="group" aria-label={tr("Radar sector filter")}>
          {GROUPS.map((g, i) => (
            <button
              key={g.label}
              type="button"
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
              className={cn(
                toggle,
                "transition-colors",
                group === i
                  ? "border-signal text-signal"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
              style={g.hue === undefined ? undefined : ({ "--hue": g.hue } as CSSProperties)}
            >
              {g.hue === undefined ? null : (
                <span aria-hidden="true" className="hue-bg inline-block size-2 rounded-full" />
              )}
              {tr(g.label)}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            aria-pressed={listOpen}
            onClick={() => setListOpen((v) => !v)}
            className={cn(
              toggle,
              listOpen
                ? "border-signal text-signal"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="size-3" aria-hidden="true" />
            {tr("List")}
          </button>
          <button
            type="button"
            aria-pressed={frozen}
            onClick={() => setFrozen((f) => !f)}
            className={cn(
              toggle,
              "motion-reduce:hidden",
              frozen
                ? "border-foreground text-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {frozen ? (
              <Play className="size-3" aria-hidden="true" />
            ) : (
              <Pause className="size-3" aria-hidden="true" />
            )}
            {frozen ? tr("Resume") : tr("Freeze")}
          </button>
        </div>
      </div>

      {listOpen ? (
        <ol
          className="well mt-4 max-h-[26rem] overflow-y-auto"
          aria-label={tr("Repos on the radar")}
        >
          {blips.map((b) => (
            <li key={b.repo.id} className="border-b border-border last:border-b-0">
              <ContactRow repo={b.repo} rank={b.rank} onPick={() => setOpenId(b.repo.id)} />
            </li>
          ))}
          {blips.length === 0 ? (
            <li className="label-mono p-4 text-muted-foreground">
              {tr("No repos in this band yet")}
            </li>
          ) : null}
        </ol>
      ) : (
        <div
          data-frozen={frozen ? "" : undefined}
          className="radar-field relative isolate mx-auto mt-5 aspect-square w-full max-w-[420px]"
        >
          <div className="absolute inset-0 rounded-full border border-signal/30 bg-background/40" />
          {[78, 56, 34, 12].map((size) => (
            <div
              key={size}
              className="absolute rounded-full border border-signal/15"
              style={{ inset: `${(100 - size) / 2}%` }}
            />
          ))}
          <div className="absolute inset-y-0 left-1/2 w-px bg-signal/10" />
          <div className="absolute inset-x-0 top-1/2 h-px bg-signal/10" />
          <div className="absolute inset-0 overflow-hidden rounded-full opacity-40">
            <div
              className="radar-sweep absolute inset-0 rounded-full"
              style={{ animationPlayState: frozen ? "paused" : "running" }}
            />
          </div>
          <div className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal/70" />

          {blips.map(({ repo, rank, left, top }) => (
            <button
              key={repo.id}
              type="button"
              aria-haspopup="dialog"
              aria-label={tr("{fullName}, rank {rank}, momentum {momentum}. Open summary", {
                fullName: repo.full_name,
                rank,
                momentum: formatMomentum(repo) ?? tr("warming up"),
              })}
              onClick={() => pick(repo.id)}
              className="group absolute flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full hover:z-50! focus-visible:z-50!"
              style={
                {
                  left: `${left}%`,
                  top: `${top}%`,
                  zIndex: 40 - rank,
                  "--hue": groupHue(repo.sector),
                } as CSSProperties
              }
            >
              <span
                className={cn(
                  "hue-bg block rounded-full transition-transform group-hover:scale-150 group-focus-visible:scale-150",
                  rank <= 5 ? "blip-pulse size-3" : rank <= 15 ? "size-2" : "size-1.5 opacity-70",
                )}
              />
              <span className="pointer-events-none absolute left-1/2 top-full hidden -translate-x-1/2 whitespace-nowrap overlay px-2 py-1 font-mono text-xs text-popover-foreground group-hover:block group-focus-visible:block">
                #{rank} {repo.full_name} · {formatMomentum(repo) ?? tr("warming up")}
              </span>
            </button>
          ))}

          {blips.length === 0 ? (
            <p className="label-mono absolute inset-x-0 top-[58%] text-center text-muted-foreground">
              {tr("No repos in this band yet")}
            </p>
          ) : null}
        </div>
      )}
      <p className="label-mono mt-4 text-center text-muted-foreground">
        {tr("{length} repos · centre = highest momentum · tap a dot, or use List", {
          length: blips.length,
        })}
      </p>
      {/* How to read a dot: colour is the sector, the pulse marks the top 5, size the rank. */}
      <ul
        aria-label={tr("Radar legend")}
        className="label-mono mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-muted-foreground"
      >
        <li className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="flex items-center gap-0.5">
            {GROUPS.map((g) =>
              g.hue === undefined ? null : (
                <span
                  key={g.label}
                  className="hue-bg block size-2 rounded-full"
                  style={{ "--hue": g.hue } as CSSProperties}
                />
              ),
            )}
          </span>
          {tr("Colour = sector group, as on the chips above")}
        </li>
        <li className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="relative flex size-4 items-center justify-center">
            <span className="hue-bg blip-pulse block size-3 rounded-full" />
          </span>
          {tr("Pulsing glow = top 5 by momentum")}
        </li>
        <li className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="flex items-center gap-1">
            <span className="hue-bg block size-2 rounded-full" />
            <span className="hue-bg block size-1.5 rounded-full opacity-70" />
          </span>
          {tr("Smaller = lower rank (6–15, then 16+)")}
        </li>
      </ul>

      <Dialog open={crowd.length > 0} onOpenChange={(o) => (o ? undefined : setHotspot(null))}>
        {crowd.length > 0 ? (
          <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md gap-0 overflow-y-auto p-0">
            <div className="p-5 pr-12">
              <DialogTitle className="display-sm">
                {tr("{length} repos in this hotspot", { length: crowd.length })}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                {tr("These dots sit close together. Pick one to open its summary.")}
              </DialogDescription>
            </div>
            <ol className="border-t border-border">
              {crowd.map((b) => (
                <li key={b.repo.id} className="border-b border-border last:border-b-0">
                  <ContactRow
                    repo={b.repo}
                    rank={b.rank}
                    onPick={() => {
                      setHotspot(null);
                      setOpenId(b.repo.id);
                    }}
                  />
                </li>
              ))}
            </ol>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={current !== undefined} onOpenChange={(o) => (o ? undefined : setOpenId(null))}>
        {current ? (
          <ContactDialog
            repo={current.repo}
            rank={current.rank}
            total={blips.length}
            onStep={step}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

/** A large, tap-friendly row for one radar contact; used by the list view and the hotspot chooser. */
function ContactRow({ repo, rank, onPick }: { repo: RepoRow; rank: number; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onPick}
      style={{ "--hue": groupHue(repo.sector) } as CSSProperties}
      className="grid min-h-12 w-full grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-accent"
    >
      <span className="num w-6 text-sm text-muted-foreground">{String(rank).padStart(2, "0")}</span>
      <span className="hue-bg size-2 rounded-full" aria-hidden="true" />
      <span className="min-w-0 truncate font-mono text-sm">
        <span className="text-muted-foreground">{repo.owner}/</span>
        {repo.name}
      </span>
      <span className="text-sm text-signal">
        <Momentum repo={repo} />
      </span>
    </button>
  );
}

/** The pop-up a radar blip opens: a short summary with a way into the full dossier. */
function ContactDialog({
  repo,
  rank,
  total,
  onStep,
}: {
  repo: RepoRow;
  rank: number;
  total: number;
  onStep: (by: number) => void;
}) {
  const tr = useT();
  const hot = classifySignal(repo) === "BREAKOUT";
  const action =
    "label-mono inline-flex min-h-11 items-center justify-center gap-2 border border-border px-3 text-foreground/90 transition-colors hover:border-signal hover:text-signal";
  return (
    <DialogContent
      className={cn(
        "max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg gap-0 overflow-y-auto p-0",
        hot ? "glow-hot" : "glow-signal",
      )}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onStep(1);
        if (e.key === "ArrowLeft") onStep(-1);
      }}
    >
      <div className="p-5 pr-12">
        <p className="label-mono text-muted-foreground" aria-live="polite">
          {tr("// Contact {rank} of {total}", { rank, total })}
        </p>
        <div className="mt-3 flex min-w-0 items-center gap-3">
          {repo.avatar_url ? (
            <img
              src={`${repo.avatar_url}&s=96`}
              alt=""
              width={40}
              height={40}
              className="avatar size-10 shrink-0"
            />
          ) : null}
          <DialogTitle className="min-w-0 break-words font-mono text-lg font-medium leading-tight">
            <span className="text-muted-foreground">{repo.owner}/</span>
            {repo.name}
          </DialogTitle>
        </div>
        <DialogDescription
          dir="auto"
          className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground"
        >
          {repo.description ?? tr("This repository has no description.")}
        </DialogDescription>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <SectorChip sector={repo.sector} />
          <SignalBadge repo={repo} />
          <EarlyChip repo={repo} />
          {repo.language ? (
            <span className="label-mono text-muted-foreground">{repo.language}</span>
          ) : null}
        </div>
      </div>

      <TileGrid className="grid-cols-2 sm:grid-cols-4">
        <Tile label={tr("Stars")} value={<Count n={repo.stars} />} />
        <Tile
          label={tr("Momentum")}
          value={formatMomentum(repo) ?? undefined}
          pending={formatMomentum(repo) === null}
          tone={hot ? "hot" : "signal"}
          info="momentum"
        />
        <Tile
          label="24h"
          value={
            <span className="font-mono text-lg font-normal">
              <Velocity value={repo.v24h} measured={repo.v24h_measured} />
            </span>
          }
        />
        <Tile
          label="7d"
          value={
            <span className="font-mono text-lg font-normal">
              <Velocity value={repo.v7d} measured={repo.v7d_measured} />
            </span>
          }
        />
      </TileGrid>

      {(repo.spark?.length ?? 0) >= 2 ? (
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <span className="label-mono text-muted-foreground">{tr("Recent stars")}</span>
          <Spark points={repo.spark} hot={hot} className="h-8 w-40" />
        </div>
      ) : null}

      <div className="grid gap-2 p-5">
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className="btn-solid gap-2"
        >
          {tr("Open full dossier")} <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
        <div className="grid grid-cols-3 gap-2">
          <Link to="/compare" search={{ a: repo.full_name, b: "" }} className={action}>
            <GitCompareArrows className="size-4" aria-hidden="true" /> {tr("Compare")}
          </Link>
          <Link to="/scanner" search={{ repo: repo.full_name }} className={action}>
            <ShieldCheck className="size-4" aria-hidden="true" /> {tr("Scan")}
          </Link>
          <WatchButton fullName={repo.full_name} withLabel />
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border p-2">
        <button
          type="button"
          onClick={() => onStep(-1)}
          className="label-mono inline-flex min-h-11 items-center gap-2 px-3 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> {tr("Previous")}
        </button>
        <span className="label-mono hidden text-muted-foreground sm:inline">
          {tr("← → to step through")}
        </span>
        <button
          type="button"
          onClick={() => onStep(1)}
          className="label-mono inline-flex min-h-11 items-center gap-2 px-3 text-muted-foreground hover:text-foreground"
        >
          {tr("Next")} <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </DialogContent>
  );
}

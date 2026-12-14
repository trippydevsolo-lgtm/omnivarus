import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ArrowUpRight, GitCompareArrows, Pause, Play, ShieldCheck } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";

import { Tile, TileGrid } from "@/components/kit";
import { EarlyChip, SectorChip, SignalBadge, Spark, Velocity, WatchButton } from "@/components/repo-bits";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { RepoLike as RepoRow } from "@/lib/radar.queries";
import { SECTOR_NAMES, sectorHue } from "@/lib/sectors";
import { classifySignal, formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

const GROUPS: { label: string; sectors: string[] | null }[] = [
  { label: "All", sectors: null },
  { label: "AI", sectors: ["AI & Agents", "LLMs", "Data & Analytics"] },
  { label: "Languages", sectors: ["Rust", "Go", "Python", "TypeScript", "Systems"] },
  { label: "Web", sectors: ["Frontend", "Frameworks", "Mobile", "DevTools", "Creative Coding", "GameDev"] },
  { label: "Infra", sectors: ["Cloud & Infra", "DevOps", "Databases", "Self-hosted"] },
  { label: "Security", sectors: ["Cybersecurity", "Web3", "Supply Chain", "AppSec & Scanners", "Identity & Crypto"] },
];

const SPEEDS = [
  { label: "Standard", seconds: 8 },
  { label: "Turbo", seconds: 3 },
];

// Stable 0..1 value from a repository id, so a blip keeps its spot between sweeps.
const jitter = (id: number) => ((id * 2654435761) % 1000) / 1000;

export function RadarScope({ repos }: { repos: RepoRow[] }) {
  const [group, setGroup] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [frozen, setFrozen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Radar sector filter">
          {GROUPS.map((g, i) => (
            <button
              key={g.label}
              type="button"
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
              className={cn(
                "label-mono border px-2.5 py-1.5 transition-colors",
                group === i ? "border-signal bg-signal text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1" role="group" aria-label="Sweep speed">
          {SPEEDS.map((s, i) => (
            <button
              key={s.label}
              type="button"
              aria-pressed={!frozen && speed === i}
              onClick={() => {
                setSpeed(i);
                setFrozen(false);
              }}
              className={cn(
                "label-mono border px-2.5 py-1.5",
                !frozen && speed === i ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={frozen}
            onClick={() => setFrozen((f) => !f)}
            className={cn(
              "label-mono inline-flex items-center gap-1.5 border px-2.5 py-1.5",
              frozen ? "border-hot text-hot" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {frozen ? <Play className="size-3" /> : <Pause className="size-3" />}
            {frozen ? "Resume" : "Freeze"}
          </button>
        </div>
      </div>

      <div className="relative isolate mx-auto mt-6 aspect-square w-full max-w-[560px]">
        <div className="absolute inset-0 rounded-full border border-signal/60 bg-background/70" />
        {[78, 56, 34, 12].map((size, i) => (
          <div
            key={size}
            className="absolute rounded-full border border-signal/25"
            style={{ inset: `${(100 - size) / 2}%` }}
          >
            <span className="label-mono absolute left-1/2 top-1 -translate-x-1/2 text-signal/60">
              {["Edge", "Low", "Mid", "High"][i]}
            </span>
          </div>
        ))}
        <div className="absolute inset-y-0 left-1/2 w-px bg-signal/20" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-signal/20" />
        <div className="absolute inset-0 overflow-hidden rounded-full">
          <div
            className="radar-sweep absolute inset-0 rounded-full"
            style={
              {
                "--sweep": `${SPEEDS[speed]?.seconds ?? 8}s`,
                animationPlayState: frozen ? "paused" : "running",
              } as CSSProperties
            }
          />
        </div>
        <div className="glow-signal absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal" />

        {blips.map(({ repo, rank, left, top }) => (
          <button
            key={repo.id}
            type="button"
            aria-haspopup="dialog"
            aria-label={`${repo.full_name}, rank ${rank}, momentum ${repo.momentum.toFixed(1)}. Open summary`}
            onClick={() => setOpenId(repo.id)}
            className="group absolute flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full hover:z-50! focus-visible:z-50!"
            style={{ left: `${left}%`, top: `${top}%`, zIndex: 40 - rank, "--hue": sectorHue(repo.sector) } as CSSProperties}
          >
            <span
              className={cn(
                "hue-bg block rounded-full transition-transform group-hover:scale-150 group-focus-visible:scale-150",
                rank <= 5 ? "blip-pulse size-3.5" : rank <= 15 ? "size-2.5" : "size-1.5",
              )}
            />
            <span className="pointer-events-none absolute left-1/2 top-full hidden -translate-x-1/2 whitespace-nowrap border border-border bg-popover px-2 py-1 font-mono text-xs text-popover-foreground group-hover:block group-focus-visible:block">
              #{rank} {repo.full_name} · {repo.momentum.toFixed(1)}
            </span>
          </button>
        ))}

        {blips.length === 0 ? (
          <p className="label-mono absolute inset-x-0 top-[58%] text-center text-muted-foreground">
            No contacts in this band yet
          </p>
        ) : null}
      </div>
      <p className="label-mono mt-4 text-center text-muted-foreground">
        {blips.length} contacts · closer to the centre = higher momentum · colour = sector · click a blip for details
      </p>

      <Dialog open={current !== undefined} onOpenChange={(o) => (o ? undefined : setOpenId(null))}>
        {current ? <ContactDialog repo={current.repo} rank={current.rank} total={blips.length} onStep={step} /> : null}
      </Dialog>
    </div>
  );
}

/** The pop-up a radar blip opens: a short summary with a way into the full dossier. */
function ContactDialog({ repo, rank, total, onStep }: { repo: RepoRow; rank: number; total: number; onStep: (by: number) => void }) {
  const hot = classifySignal(repo) === "BREAKOUT";
  const action = "label-mono inline-flex min-h-11 items-center justify-center gap-2 border border-border px-3 text-foreground/90 transition-colors hover:border-signal hover:text-signal";
  return (
    <DialogContent
      className={cn("max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg gap-0 overflow-y-auto rounded-none border-signal/60 bg-popover p-0 sm:rounded-none", hot ? "glow-hot" : "glow-signal")}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onStep(1);
        if (e.key === "ArrowLeft") onStep(-1);
      }}
    >
      <div className="p-5 pr-12">
        <p className="label-mono text-signal" aria-live="polite">// Contact {rank} of {total}</p>
        <div className="mt-3 flex min-w-0 items-center gap-3">
          {repo.avatar_url ? <img src={`${repo.avatar_url}&s=96`} alt="" width={40} height={40} className="size-10 shrink-0 border border-border" /> : null}
          <DialogTitle className="min-w-0 break-words font-mono text-lg font-medium leading-tight">
            <span className="text-muted-foreground">{repo.owner}/</span>{repo.name}
          </DialogTitle>
        </div>
        <DialogDescription className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {repo.description ?? "This repository has no description."}
        </DialogDescription>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <SectorChip sector={repo.sector} />
          <SignalBadge repo={repo} />
          <EarlyChip repo={repo} />
          {repo.language ? <span className="label-mono text-muted-foreground">{repo.language}</span> : null}
        </div>
      </div>

      <TileGrid className="grid-cols-2 border-l-0 sm:grid-cols-4 [&>*:nth-child(2n)]:border-r-0 sm:[&>*:nth-child(2n)]:border-r sm:[&>*:nth-child(4n)]:border-r-0 [&>*]:bg-transparent">
        <Tile label="Stars" value={formatCompact(repo.stars)} />
        <Tile label="Momentum" value={repo.momentum.toFixed(1)} tone={hot ? "hot" : "signal"} info="momentum" />
        <Tile label="24h" value={<span className="font-mono text-lg font-normal"><Velocity value={repo.v24h} measured={repo.v24h_measured} /></span>} />
        <Tile label="7d" value={<span className="font-mono text-lg font-normal"><Velocity value={repo.v7d} measured={repo.v7d_measured} /></span>} />
      </TileGrid>

      {(repo.spark?.length ?? 0) >= 2 ? (
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <span className="label-mono text-muted-foreground">Recent stars</span>
          <Spark points={repo.spark} hot={hot} className="h-8 w-40" />
        </div>
      ) : null}

      <div className="grid gap-2 p-5">
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className="label-mono inline-flex min-h-12 items-center justify-center gap-2 bg-signal px-4 font-bold text-primary-foreground hover:bg-signal/90"
        >
          Open full dossier <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
        <div className="grid grid-cols-3 gap-2">
          <Link to="/compare" search={{ a: repo.full_name, b: "" }} className={action}>
            <GitCompareArrows className="size-4" aria-hidden="true" /> Compare
          </Link>
          <Link to="/scanner" search={{ repo: repo.full_name }} className={action}>
            <ShieldCheck className="size-4" aria-hidden="true" /> Scan
          </Link>
          <WatchButton fullName={repo.full_name} withLabel />
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border p-2">
        <button type="button" onClick={() => onStep(-1)} className="label-mono inline-flex min-h-11 items-center gap-2 px-3 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" /> Previous
        </button>
        <span className="label-mono hidden text-muted-foreground sm:inline">← → to step through</span>
        <button type="button" onClick={() => onStep(1)} className="label-mono inline-flex min-h-11 items-center gap-2 px-3 text-muted-foreground hover:text-foreground">
          Next <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </DialogContent>
  );
}

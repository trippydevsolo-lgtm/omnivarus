import { Link } from "@tanstack/react-router";
import { Pause, Play } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";

import type { RepoLike as RepoRow } from "@/lib/radar.queries";
import { SECTOR_NAMES, sectorHue } from "@/lib/sectors";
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

      <div className="relative mx-auto mt-6 aspect-square w-full max-w-[560px]">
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
          <Link
            key={repo.id}
            to="/repo/$owner/$name"
            params={{ owner: repo.owner, name: repo.name }}
            aria-label={`${repo.full_name}, momentum ${repo.momentum.toFixed(1)}, rank ${rank}`}
            className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 p-1.5 hover:z-20 focus-visible:z-20"
            style={{ left: `${left}%`, top: `${top}%`, "--hue": sectorHue(repo.sector) } as CSSProperties}
          >
            <span
              className={cn(
                "hue-bg block rounded-full transition-transform group-hover:scale-150",
                rank <= 5 ? "blip-pulse size-3.5" : rank <= 15 ? "size-2.5" : "size-1.5",
              )}
            />
            <span className="pointer-events-none absolute left-1/2 top-full hidden -translate-x-1/2 whitespace-nowrap border border-border bg-popover px-2 py-1 font-mono text-xs text-popover-foreground group-hover:block group-focus-visible:block">
              #{rank} {repo.full_name} · {repo.momentum.toFixed(1)}
            </span>
          </Link>
        ))}

        {blips.length === 0 ? (
          <p className="label-mono absolute inset-x-0 top-[58%] text-center text-muted-foreground">
            No contacts in this band yet
          </p>
        ) : null}
      </div>
      <p className="label-mono mt-4 text-center text-muted-foreground">
        {blips.length} contacts · closer to the centre = higher momentum · colour = sector
      </p>
    </div>
  );
}

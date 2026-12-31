import { Link } from "@tanstack/react-router";

import type { RepoRow } from "@/lib/radar.queries";
import { classifySignal, formatCompact, formatMomentum } from "@/lib/signals";

import { useT } from "@/i18n";
function Line({ repo, right, hot }: { repo: RepoRow; right: string; hot?: boolean }) {
  return (
    <li>
      <Link
        to="/repo/$owner/$name"
        params={{ owner: repo.owner, name: repo.name }}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 py-1.5 font-mono text-xs"
      >
        <span className="truncate text-foreground/85 group-hover:text-signal">
          <span className="text-muted-foreground" aria-hidden="true">
            ›{" "}
          </span>
          {/* Owner too: a repo named like its owner ("future-agi") read as the leader beside it. */}
          <span className="text-muted-foreground">{repo.owner}/</span>
          {repo.name}
        </span>
        <span className={`tabular-nums ${hot ? "text-hot" : "text-signal"}`}>{right}</span>
      </Link>
    </li>
  );
}

/** Desktop-only rail at the left of the home hero: movers, launches and calls as plain terminal lines. */
export function HeroFeed({
  top,
  fresh,
  calls,
  callsNote,
}: {
  top: RepoRow[];
  fresh: RepoRow[];
  calls: number;
  callsNote: string;
}) {
  const tr = useT();
  const block = "label-mono text-muted-foreground";
  return (
    <aside
      aria-label={tr("Live feed")}
      className="hidden min-w-0 self-start border-l border-border pl-5 xl:block"
    >
      <p className="label-mono text-signal">{tr("// live feed")}</p>
      <p className={`${block} mt-5`}>{tr("Top movers · momentum")}</p>
      <ol className="mt-1">
        {top.slice(1, 6).map((r) => (
          <Line
            key={r.id}
            repo={r}
            right={formatMomentum(r) ?? "warming"}
            hot={classifySignal(r) === "BREAKOUT"}
          />
        ))}
      </ol>
      <p className={`${block} mt-6`}>{tr("New launches · stars")}</p>
      <ol className="mt-1">
        {fresh.slice(0, 5).map((r) => (
          <Line key={r.id} repo={r} right={`★ ${formatCompact(r.stars)}`} />
        ))}
      </ol>
      <p className={`${block} mt-6`}>{tr("Called it")}</p>
      <Link to="/calls" className="mt-1 block py-1.5 font-mono text-xs hover:text-signal">
        <span className="text-muted-foreground" aria-hidden="true">
          ›{" "}
        </span>
        {calls === 1
          ? tr("1 call logged")
          : calls > 0
            ? tr("{n} calls logged", { n: calls })
            : callsNote}
      </Link>
      <Link
        to="/screener"
        search={{ sort: "repo_created_at" }}
        className="label-mono mt-5 inline-flex min-h-6 items-center text-muted-foreground underline underline-offset-4 hover:text-signal"
      >
        {tr("All launches")}
      </Link>
    </aside>
  );
}

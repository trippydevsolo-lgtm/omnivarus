import { Link } from "@tanstack/react-router";

import type { RepoRow } from "@/lib/radar.queries";
import { classifySignal, formatCompact } from "@/lib/signals";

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
  const block = "label-mono text-muted-foreground";
  return (
    <aside
      aria-label="Live feed"
      className="hidden min-w-0 self-start border-l border-border pl-5 xl:block"
    >
      <p className="label-mono text-signal">// live feed</p>
      <p className={`${block} mt-5`}>Top movers · momentum</p>
      <ol className="mt-1">
        {top.slice(1, 6).map((r) => (
          <Line
            key={r.id}
            repo={r}
            right={r.momentum.toFixed(1)}
            hot={classifySignal(r) === "BREAKOUT"}
          />
        ))}
      </ol>
      <p className={`${block} mt-6`}>New launches · stars</p>
      <ol className="mt-1">
        {fresh.slice(0, 5).map((r) => (
          <Line key={r.id} repo={r} right={`★ ${formatCompact(r.stars)}`} />
        ))}
      </ol>
      <p className={`${block} mt-6`}>Called it</p>
      <Link to="/calls" className="mt-1 block py-1.5 font-mono text-xs hover:text-signal">
        <span className="text-muted-foreground" aria-hidden="true">
          ›{" "}
        </span>
        {calls > 0 ? `${calls} ${calls === 1 ? "call" : "calls"} logged` : callsNote}
      </Link>
      <Link
        to="/screener"
        search={{ sort: "repo_created_at" }}
        className="label-mono mt-5 inline-block text-muted-foreground underline underline-offset-4 hover:text-signal"
      >
        All launches
      </Link>
    </aside>
  );
}

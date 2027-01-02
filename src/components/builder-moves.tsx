// Builder profile: the moves Omnivarus recorded for this builder (starting a new repo, or first
// commits to an existing one), newest first. Display only.
import { Link } from "@tanstack/react-router";

import { Panel } from "@/components/kit";
import { SectorChip } from "@/components/repo-bits";
import type { BuilderMoves as Moves } from "@/lib/builder-moves";

import { useI18n, useNum, useT } from "@/i18n";

/** Most moves listed before the rest fold into a count. */
const MOVES_LIST_MAX = 8;

function day(iso: string, tag: string) {
  return new Date(iso).toLocaleDateString(tag, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function BuilderMoves({ moves }: { moves: Moves | null }) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  if (!moves) return null;
  const shown = moves.rows.slice(0, MOVES_LIST_MAX);
  const more = moves.rows.length - shown.length;
  const figures = [
    { label: tr("Started"), value: num(moves.started) },
    { label: tr("Joined"), value: num(moves.joined) },
    { label: tr("Seen in the last 30 days"), value: num(moves.last30) },
  ];
  return (
    <Panel
      level={2}
      id="moves"
      title={tr("Recent moves")}
      note={tr(
        "A move is a builder with 1,000 or more followers starting a repo under 30 days old, or making their first commits to an older repo within 14 days. Omnivarus reads a few repos' commits every hour, so the date is when we first saw the move, which can be days after it happened.",
      )}
      className="mt-12"
    >
      <div className="card mt-4" data-testid="builder-moves">
        <dl className="card-stats p-4">
          {figures.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="num-display mt-1 text-xl tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
        <ul className="divide-y divide-border border-t border-border text-sm">
          {shown.map((m) => (
            <li key={`${m.move}/${m.repo.full_name}`} className="min-w-0 px-4 py-2.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="label-mono shrink-0 border border-border px-1.5 text-[11px] text-muted-foreground">
                  {m.move === "started" ? tr("Started") : tr("Joined")}
                </span>
                <Link
                  to="/repo/$owner/$name"
                  params={{ owner: m.repo.owner, name: m.repo.name }}
                  className="inline-flex min-h-11 min-w-0 items-center break-all font-mono underline underline-offset-4 hover:text-signal md:pointer-fine:min-h-0"
                >
                  {m.repo.full_name}
                </Link>
                <SectorChip sector={m.repo.sector} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {m.firstCommit
                  ? tr("Seen {seen} · first commit {first}", {
                      seen: day(m.seen, tag),
                      first: day(m.firstCommit, tag),
                    })
                  : tr("Seen {seen}", { seen: day(m.seen, tag) })}
              </p>
            </li>
          ))}
        </ul>
      </div>
      {more > 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {more === 1
            ? tr("1 older move not listed.")
            : tr("{n} older moves not listed.", { n: num(more) })}
        </p>
      ) : null}
    </Panel>
  );
}

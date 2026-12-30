// Builder profile: the moves Omnivarus recorded for this builder, newest first. A move is a builder
// with NOTABLE_FOLLOWERS+ followers starting a repo at most STARTED_WITHIN_DAYS old, or making their
// first commits to an older repo within JOINED_WITHIN_DAYS (see builderMove). `seen` is when Omnivarus
// first recorded it, not when it happened. Pure; the server feeds it stored rows.

export type MoveRowIn = {
  move: "started" | "joined";
  moved_at: string;
  first_commit_at: string | null;
  repo: { full_name: string; owner: string; name: string; sector: string };
};

export type BuilderMove = {
  move: "started" | "joined";
  seen: string;
  /** Only for joined: the builder's first commit we read on that repo. */
  firstCommit: string | null;
  repo: MoveRowIn["repo"];
};

export type BuilderMoves = {
  started: number;
  joined: number;
  /** Moves first recorded in the last 30 days, inclusive. */
  last30: number;
  rows: BuilderMove[];
};

const DAY = 86_400_000;

/** Null when nothing is recorded, so the profile leaves the panel out. */
export function builderMoves(rows: MoveRowIn[], now: number): BuilderMoves | null {
  const valid = rows.filter((r) => Number.isFinite(Date.parse(r.moved_at)));
  if (valid.length === 0) return null;
  const sorted = [...valid].sort((a, b) => Date.parse(b.moved_at) - Date.parse(a.moved_at));
  return {
    started: sorted.filter((r) => r.move === "started").length,
    joined: sorted.filter((r) => r.move === "joined").length,
    last30: sorted.filter((r) => now - Date.parse(r.moved_at) <= 30 * DAY).length,
    rows: sorted.map((r) => ({
      move: r.move,
      seen: r.moved_at,
      firstCommit: r.move === "joined" ? r.first_commit_at : null,
      repo: r.repo,
    })),
  };
}

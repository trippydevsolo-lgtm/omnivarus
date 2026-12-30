// Builder profile: whether the tracked repos are still being worked on, from each repo's last push
// date and archived flag as GitHub reported them at Omnivarus's latest reading. Display only.

export type UpkeepInput = {
  full_name: string;
  pushed_at: string | null;
  archived?: boolean | null;
};

export type UpkeepRow = {
  full_name: string;
  pushed_at: string | null;
  archived: boolean;
  /** Whole days since the last push, or null when GitHub gave no push date. */
  days: number | null;
};

export type Upkeep = {
  repos: number;
  /** Repos with a known push date: the denominator for the two counts below. */
  known: number;
  pushed30: number;
  pushed90: number;
  archived: number;
  /** Most recently pushed first; unknown dates last. */
  rows: UpkeepRow[];
};

const DAY = 86_400_000;

export function builderUpkeep(repos: UpkeepInput[], now: number): Upkeep | null {
  if (repos.length === 0) return null;
  const rows: UpkeepRow[] = repos.map((r) => {
    const t = r.pushed_at ? Date.parse(r.pushed_at) : NaN;
    return {
      full_name: r.full_name,
      pushed_at: Number.isFinite(t) ? r.pushed_at : null,
      archived: r.archived === true,
      days: Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / DAY)) : null,
    };
  });
  rows.sort((a, b) => {
    if (a.days === null) return b.days === null ? a.full_name.localeCompare(b.full_name) : 1;
    if (b.days === null) return -1;
    return a.days - b.days || a.full_name.localeCompare(b.full_name);
  });
  const known = rows.filter((r) => r.days !== null);
  return {
    repos: rows.length,
    known: known.length,
    pushed30: known.filter((r) => r.days! <= 30).length,
    pushed90: known.filter((r) => r.days! <= 90).length,
    archived: rows.filter((r) => r.archived).length,
    rows,
  };
}

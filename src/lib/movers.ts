import { targetStars } from "./early";
// Weekly movers: the most stars gained in the last 7 days, from Omnivarus's own stored readings.
// Pure and tested. Measured 7-day growth only (never an estimate); display only, never an input to any score.
import { starsGained } from "@/lib/signals";

export const MOVERS_LIMIT = 50;
/** Rows per page on /movers. */
export const MOVERS_PAGE_SIZE = 25;

/** What /movers can be ordered by: real stars gained, or growth as a share of the week-ago count. */
export const MOVER_SORTS = ["gain", "pct"] as const;
export type MoverSort = (typeof MOVER_SORTS)[number];

export type MoverInput = {
  id: number;
  full_name: string;
  sector: string | null;
  stars: number;
  v7d: number;
  v7d_measured: boolean;
};

export type Mover<T extends MoverInput = MoverInput> = T & {
  /** Stars gained over the last 7 days of readings. */
  gain7d: number;
  /** Stars at the start of that week, worked back from the measured growth. */
  starsWeekAgo: number;
  /** The repo's latest Call number, when it has one on the public record. */
  callN: number | null;
};

/**
 * Ranks repos by real stars gained in 7 days. Only measured windows count; a repo with no gain is left out.
 * Ties go to the bigger percentage, then the name, so the order never wobbles between requests.
 */
export function rankMovers<T extends MoverInput>(
  rows: T[],
  calls: Map<number, number>,
  opts: { sector?: string | null; limit?: number; sort?: MoverSort; asc?: boolean } = {},
): Mover<T>[] {
  const limit = opts.limit ?? MOVERS_LIMIT;
  const sort = opts.sort ?? "gain";
  const dir = opts.asc ? -1 : 1;
  return rows
    .filter((r) => r.v7d_measured && Number.isFinite(r.v7d))
    .filter((r) => !opts.sector || r.sector === opts.sector)
    .map((r) => {
      const gain7d = starsGained(r.stars, r.v7d);
      return {
        ...r,
        gain7d,
        starsWeekAgo: Math.max(0, r.stars - gain7d),
        callN: calls.get(r.id) ?? null,
      };
    })
    .filter((r) => r.gain7d > 0)
    .sort(
      (a, b) =>
        dir *
          (sort === "pct"
            ? b.v7d - a.v7d || b.gain7d - a.gain7d
            : b.gain7d - a.gain7d || b.v7d - a.v7d) || a.full_name.localeCompare(b.full_name),
    )
    .slice(0, limit);
}

/** Sectors that have at least one mover, busiest first, for the filter chips. */
export function moverSectors(rows: MoverInput[]): { sector: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of rows)
    if (r.v7d_measured && r.sector && starsGained(r.stars, r.v7d) > 0)
      counts.set(r.sector, (counts.get(r.sector) ?? 0) + 1);
  return [...counts]
    .map(([sector, count]) => ({ sector, count }))
    .sort((a, b) => b.count - a.count || a.sector.localeCompare(b.sector));
}

/** Call numbers by repo id: ordered by time then id, the same order as /calls/<n>; a repo called twice keeps its latest. */
export function callNumbers(
  calls: { id: number; repo_id: number; called_at: string }[],
): Map<number, number> {
  const sorted = [...calls].sort(
    (a, b) => new Date(a.called_at).getTime() - new Date(b.called_at).getTime() || a.id - b.id,
  );
  const out = new Map<number, number>();
  sorted.forEach((c, i) => out.set(c.repo_id, i + 1));
  return out;
}

/** Where a Call sits on a star chart: its time, stars at the Call, the +10% bar and the 7-day grade time. */
export function callMarker(
  call: { called_at: string; stars_at_call: number },
  hit7d: number,
): { t: number; stars: number; bar: number; gradeAt: number } {
  const t = new Date(call.called_at).getTime();
  return {
    t,
    stars: call.stars_at_call,
    bar: targetStars(call.stars_at_call, hit7d),
    gradeAt: t + 7 * 86_400_000,
  };
}

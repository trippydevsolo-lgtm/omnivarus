// Sector heat for the home page: each sector ranked by its typical repo, not its loudest one.
// Pure rules over rows already in the catalogue: no new GitHub calls and no database change.
import { REPO_NAME, REPO_OWNER } from "./open-source";

export type HeatInput = {
  sector: string | null;
  owner: string;
  name: string;
  momentum: number | null;
  gain_24h: number | null;
  v24h_measured: boolean | null;
};

export type SectorHeat = {
  sector: string;
  /** Repos tracked in the sector (flagged repos are never read). */
  count: number;
  /** Median momentum, so one breakout can't carry a whole sector. */
  median: number;
  /** Repos with a measured 24-hour reading. */
  measured: number;
  /** Of those, how many gained stars in the last 24 hours. */
  rising: number;
  /** Loudest repo in the sector, skipping Omnivarus's own repo. */
  loudest: { owner: string; name: string; momentum: number } | null;
};

/** Omnivarus's own repo: shown with an "ours" tag, never put forward as a sector's loudest. */
export const isOwnRepo = (owner: string, name: string) =>
  owner.toLowerCase() === REPO_OWNER.toLowerCase() &&
  name.toLowerCase() === REPO_NAME.toLowerCase();

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

/** Listed repos not yet placed in a named sector (stored as Uncatalogued, or no sector). */
export function unsortedCount(rows: HeatInput[], sectors: readonly string[]): number {
  const known = new Set(sectors);
  return rows.filter((r) => !r.sector || !known.has(r.sector)).length;
}

/** What the Sectors page and home tiles read: the ranked sectors plus the repos not sorted yet. */
export type SectorHeatData = { heat: SectorHeat[]; unsorted: number };

/** One entry per named sector (Uncatalogued and unknown sectors are left out), hottest first. */
export function sectorHeat(rows: HeatInput[], sectors: readonly string[]): SectorHeat[] {
  const known = new Set(sectors);
  const by = new Map<string, HeatInput[]>();
  for (const r of rows) {
    if (!r.sector || !known.has(r.sector)) continue;
    const list = by.get(r.sector);
    if (list) list.push(r);
    else by.set(r.sector, [r]);
  }
  const out: SectorHeat[] = [];
  for (const sector of sectors) {
    const list = by.get(sector) ?? [];
    if (list.length === 0) continue;
    const measured = list.filter((r) => r.v24h_measured);
    let loudest: SectorHeat["loudest"] = null;
    for (const r of list) {
      if (isOwnRepo(r.owner, r.name)) continue;
      const m = r.momentum ?? 0;
      if (!loudest || m > loudest.momentum) loudest = { owner: r.owner, name: r.name, momentum: m };
    }
    out.push({
      sector,
      count: list.length,
      median: median(list.map((r) => r.momentum ?? 0)),
      measured: measured.length,
      rising: measured.filter((r) => (r.gain_24h ?? 0) > 0).length,
      loudest,
    });
  }
  // Ties fall back to the share rising, then the name, so the order never flickers.
  return out.sort(
    (a, b) =>
      b.median - a.median ||
      b.rising / Math.max(1, b.measured) - a.rising / Math.max(1, a.measured) ||
      a.sector.localeCompare(b.sector),
  );
}

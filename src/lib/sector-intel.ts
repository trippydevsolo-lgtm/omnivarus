// Sector Intelligence: one pass over rows already in the catalogue, shared by the Heatmap, Table
// and Charts views. Pure rules, no GitHub calls and no database change. Every figure says how it
// was got: measured from stored snapshots, estimated, or not available yet.
import { classifySignal, hasGrowthEvidence, type SignalLabel } from "./signals";
import { isOwnRepo } from "./sector-heat";

export type IntelInput = {
  sector: string | null;
  owner: string;
  name: string;
  stars: number;
  momentum: number | null;
  v1h: number | null;
  v24h: number | null;
  v7d: number | null;
  v1h_measured: boolean | null;
  v24h_measured: boolean | null;
  v7d_measured: boolean | null;
  gain_24h: number | null;
  repo_created_at: string | null;
};

export const WINDOWS = ["1h", "24h", "7d"] as const;
export type WindowId = (typeof WINDOWS)[number];

/** Fewer measured repos than this and a sector's median growth isn't shown: too few to be typical. */
export const MIN_MEASURED = 3;

/**
 * measured: from at least MIN_MEASURED repos with a stored reading for that window.
 * insufficient: some readings, but fewer than MIN_MEASURED.
 * unavailable: no repo in the sector has a stored reading for that window yet.
 */
export type DataState = "measured" | "estimated" | "insufficient" | "unavailable";

export type WindowStat = {
  /** Repos with a measured reading for this window. */
  measured: number;
  /** Median growth in percent over those repos, or null when there are too few. */
  median: number | null;
  state: Exclude<DataState, "estimated">;
};

export type SignalCounts = Record<SignalLabel, number>;

export type TopRepo = { owner: string; name: string; momentum: number; signal: SignalLabel };

export type SectorIntel = {
  sector: string;
  count: number;
  /** Median momentum of the sector's typical repo, 0 to 100. */
  median: number;
  /** Repos whose 1h, 24h and 7d windows are all measured. */
  fullyMeasured: number;
  /** "estimated" when fewer than half the repos have all three windows measured. */
  medianState: "measured" | "estimated";
  windows: Record<WindowId, WindowStat>;
  /** Stars gained in the last 24 hours, summed over repos with a measured 24h window. */
  gained24h: number;
  signals: SignalCounts;
  /** Repos created on GitHub in the last 7 and 30 days. */
  launches7d: number;
  launches30d: number;
  /** Up to three loudest repos, Omnivarus's own repo left out. */
  top: TopRepo[];
};

export type SectorIntelData = {
  sectors: SectorIntel[];
  unsorted: number;
  /** When the catalogue rows were read, ISO time. */
  readAt: string;
};

/** At most this many sectors side by side. */
export const MAX_COMPARE = 4;

/** Growth in percent with its sign, rounded to one place; a hair either side of 0 reads 0.0%. */
export function pct(n: number): string {
  const v = Math.abs(n) < 0.05 ? 0 : n;
  return `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

const DAY = 86_400_000;

function windowStat(list: IntelInput[], w: WindowId): WindowStat {
  const vals: number[] = [];
  for (const r of list) {
    const on = w === "1h" ? r.v1h_measured : w === "24h" ? r.v24h_measured : r.v7d_measured;
    const v = w === "1h" ? r.v1h : w === "24h" ? r.v24h : r.v7d;
    if (on && v !== null && Number.isFinite(v)) vals.push(v);
  }
  if (vals.length === 0) return { measured: 0, median: null, state: "unavailable" };
  if (vals.length < MIN_MEASURED)
    return { measured: vals.length, median: null, state: "insufficient" };
  return { measured: vals.length, median: median(vals), state: "measured" };
}

function signalOf(r: IntelInput): SignalLabel {
  return classifySignal({
    stars: r.stars,
    momentum: r.momentum ?? 0,
    v1h: r.v1h ?? 0,
    v1h_measured: !!r.v1h_measured,
    v24h: r.v24h ?? 0,
    v24h_measured: !!r.v24h_measured,
    v7d: r.v7d ?? 0,
    v7d_measured: !!r.v7d_measured,
  });
}

/** One entry per named sector with tracked repos, in the order of `sectors`. */
export function sectorIntel(
  rows: IntelInput[],
  sectors: readonly string[],
  now: number,
): SectorIntel[] {
  const known = new Set(sectors);
  const by = new Map<string, IntelInput[]>();
  for (const r of rows) {
    if (!r.sector || !known.has(r.sector)) continue;
    const list = by.get(r.sector);
    if (list) list.push(r);
    else by.set(r.sector, [r]);
  }
  const out: SectorIntel[] = [];
  for (const sector of sectors) {
    const list = by.get(sector);
    if (!list || list.length === 0) continue;
    const signals: SignalCounts = { BREAKOUT: 0, CLIMBING: 0, STEADY: 0, COOLING: 0 };
    let gained24h = 0;
    let fullyMeasured = 0;
    let launches7d = 0;
    let launches30d = 0;
    const ranked: TopRepo[] = [];
    for (const r of list) {
      const signal = signalOf(r);
      signals[signal]++;
      if (r.v24h_measured && r.gain_24h !== null) gained24h += Math.max(0, r.gain_24h);
      if (r.v1h_measured && r.v24h_measured && r.v7d_measured) fullyMeasured++;
      const born = r.repo_created_at ? Date.parse(r.repo_created_at) : NaN;
      if (Number.isFinite(born)) {
        const age = now - born;
        if (age >= 0 && age <= 30 * DAY) launches30d++;
        if (age >= 0 && age <= 7 * DAY) launches7d++;
      }
      if (!isOwnRepo(r.owner, r.name) && hasGrowthEvidence({ ...windowsOf(r), stars: r.stars }))
        ranked.push({ owner: r.owner, name: r.name, momentum: r.momentum ?? 0, signal });
    }
    ranked.sort((a, b) => b.momentum - a.momentum || a.name.localeCompare(b.name));
    out.push({
      sector,
      count: list.length,
      median: median(list.map((r) => r.momentum ?? 0)) ?? 0,
      fullyMeasured,
      medianState: fullyMeasured * 2 >= list.length ? "measured" : "estimated",
      windows: {
        "1h": windowStat(list, "1h"),
        "24h": windowStat(list, "24h"),
        "7d": windowStat(list, "7d"),
      },
      gained24h,
      signals,
      launches7d,
      launches30d,
      top: ranked.slice(0, 3),
    });
  }
  return out;
}

function windowsOf(r: IntelInput) {
  return {
    v1h_measured: !!r.v1h_measured,
    v24h_measured: !!r.v24h_measured,
    v7d_measured: !!r.v7d_measured,
  };
}

// ---- Table rules, shared so the CSV and the screen never disagree ----

export const INTEL_SORTS = [
  "median",
  "count",
  "move",
  "gained",
  "breakout",
  "launches",
  "name",
] as const;
export type IntelSort = (typeof INTEL_SORTS)[number];

export const INTEL_FILTERS = ["breakout", "cooling", "launches", "measured"] as const;
export type IntelFilter = (typeof INTEL_FILTERS)[number];

/** Sort key; null (not enough readings) always sorts last, whichever way the column runs. */
function sortKey(s: SectorIntel, sort: IntelSort): number | string | null {
  switch (sort) {
    case "count":
      return s.count;
    case "move":
      return s.windows["24h"].median;
    case "gained":
      return s.windows["24h"].measured > 0 ? s.gained24h : null;
    case "breakout":
      return s.signals.BREAKOUT;
    case "launches":
      return s.launches30d;
    case "name":
      return s.sector;
    default:
      return s.median;
  }
}

/** Numbers run high to low and names A to Z by default; `asc` flips either. */
export function sortIntel(rows: SectorIntel[], sort: IntelSort, asc: boolean): SectorIntel[] {
  const dir = asc ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = sortKey(a, sort);
    const y = sortKey(b, sort);
    if (x === null && y !== null) return 1;
    if (y === null && x !== null) return -1;
    let d = 0;
    if (typeof x === "string" && typeof y === "string") d = x.localeCompare(y);
    else if (typeof x === "number" && typeof y === "number") d = y - x;
    return d * dir || a.sector.localeCompare(b.sector);
  });
}

export function filterIntel(
  rows: SectorIntel[],
  q: string | undefined,
  has: IntelFilter | undefined,
): SectorIntel[] {
  const needle = (q ?? "").trim().toLowerCase();
  return rows.filter((s) => {
    if (needle && !s.sector.toLowerCase().includes(needle)) return false;
    if (has === "breakout") return s.signals.BREAKOUT > 0;
    if (has === "cooling") return s.signals.COOLING > 0;
    if (has === "launches") return s.launches30d > 0;
    if (has === "measured") return s.windows["24h"].state === "measured";
    return true;
  });
}

/** Rank by median momentum, the order the page has always used. */
export function rankOf(rows: SectorIntel[]): Map<string, number> {
  return new Map(sortIntel(rows, "median", false).map((s, i) => [s.sector, i + 1]));
}

function csvCell(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV of exactly the rows on screen, with each figure's data state beside it. */
export function intelCsv(rows: SectorIntel[], readAt: string): string {
  const head = [
    "sector",
    "repos",
    "median_momentum",
    "median_momentum_state",
    "growth_1h_median_pct",
    "growth_1h_state",
    "growth_1h_measured_repos",
    "growth_24h_median_pct",
    "growth_24h_state",
    "growth_24h_measured_repos",
    "growth_7d_median_pct",
    "growth_7d_state",
    "growth_7d_measured_repos",
    "stars_gained_24h_measured",
    "breakout",
    "climbing",
    "steady",
    "cooling",
    "launched_7d",
    "launched_30d",
    "read_at",
  ];
  const round = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);
  const lines = rows.map((s) =>
    [
      s.sector,
      s.count,
      round(s.median),
      s.medianState,
      ...WINDOWS.flatMap((w) => [
        round(s.windows[w].median),
        s.windows[w].state,
        s.windows[w].measured,
      ]),
      s.windows["24h"].measured > 0 ? s.gained24h : null,
      s.signals.BREAKOUT,
      s.signals.CLIMBING,
      s.signals.STEADY,
      s.signals.COOLING,
      s.launches7d,
      s.launches30d,
      readAt,
    ]
      .map(csvCell)
      .join(","),
  );
  return [head.join(","), ...lines].join("\n") + "\n";
}

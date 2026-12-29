// Sector history for the Sectors Chart: one row per sector per UTC day, kept in `sector_daily`.
// Star figures are measured: each repo's last stored reading of the day against its last reading
// of the day before. Momentum and the signal mix were never saved before recording began, so they
// are only filled on days recorded within a few hours of the day closing, never made up later.
import { median, MIN_MEASURED } from "./sector-intel";

const DAY_MS = 86_400_000;

/** Momentum and signals count as that day's close only if read this soon after the day ends. */
export const CLOSE_WINDOW_MS = 6 * 3_600_000;

/** Missing days are filled only this far back, so the check reads one small page. */
export const FILL_DAYS = 30;

/** The oldest day a run looks at for a missing day. */
export function fillFrom(now: number): string {
  return utcDay(now - FILL_DAYS * DAY_MS);
}

/** At most this many days are read for the Chart. */
export const HISTORY_DAYS = 90;

export type SectorDayRow = {
  day: string;
  sector: string;
  repos: number;
  stars_measured: number;
  stars_gained: number;
  median_growth: number | null;
  median_momentum: number | null;
  breakout: number | null;
  climbing: number | null;
  steady: number | null;
  cooling: number | null;
  source: "backfill" | "daily";
};

export type Member = { id: number; sector: string };

/** "2026-12-29" for a time, in UTC. */
export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  return utcDay(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS);
}

/**
 * The next day to record, or null when every closed day is in. A day is closed once it has ended
 * in UTC. Yesterday goes first while the catalogue still stands for its close, so its momentum and
 * signals are kept; otherwise the oldest missing day. The first day needs a reading the day
 * before it, so it is the day after the first stored reading.
 */
export function nextDayToRecord(
  recorded: ReadonlySet<string>,
  firstReadingDay: string | null,
  now: number,
): string | null {
  if (!firstReadingDay) return null;
  const yesterday = utcDay(now - DAY_MS);
  if (!recorded.has(yesterday) && isCloseOf(yesterday, now) && yesterday > firstReadingDay)
    return yesterday;
  const start = addDays(firstReadingDay, 1);
  const bound = fillFrom(now);
  for (let d = start < bound ? bound : start; d <= yesterday; d = addDays(d, 1))
    if (!recorded.has(d)) return d;
  return null;
}

/** How many closed days the history still lacks: what the Q-Day scans wait behind on Status. */
export function daysToRecord(
  recorded: ReadonlySet<string>,
  firstReadingDay: string | null,
  now: number,
): number {
  if (!firstReadingDay) return 0;
  const yesterday = utcDay(now - DAY_MS);
  const start = addDays(firstReadingDay, 1);
  const bound = fillFrom(now);
  let n = 0;
  for (let d = start < bound ? bound : start; d <= yesterday; d = addDays(d, 1))
    if (!recorded.has(d)) n++;
  return n;
}

/** Whether the catalogue read now still stands for `day`'s close. */
export function isCloseOf(day: string, now: number): boolean {
  const end = Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  return now >= end && now - end <= CLOSE_WINDOW_MS;
}

export type CloseSignals = {
  sector: string;
  median: number;
  signals: { BREAKOUT: number; CLIMBING: number; STEADY: number; COOLING: number };
};

/**
 * One day's rows. Members are today's catalogue: flagged and adult repos already left out, each in
 * the sector it is in now. `prev` and `close` map repo id to its last star reading of the day
 * before and of the day. Signals, when given, are the catalogue's reading at the day's close.
 */
export function dayRows(
  day: string,
  sectors: readonly string[],
  members: Member[],
  prev: Map<number, number>,
  close: Map<number, number>,
  signals: CloseSignals[] | null,
): SectorDayRow[] {
  const known = new Set(sectors);
  const by = new Map<string, Member[]>();
  for (const m of members) {
    if (!known.has(m.sector)) continue;
    const list = by.get(m.sector);
    if (list) list.push(m);
    else by.set(m.sector, [m]);
  }
  const bySector = new Map((signals ?? []).map((s) => [s.sector, s]));
  const out: SectorDayRow[] = [];
  for (const sector of sectors) {
    const list = by.get(sector);
    if (!list || list.length === 0) continue;
    let gained = 0;
    const growth: number[] = [];
    for (const m of list) {
      const a = prev.get(m.id);
      const b = close.get(m.id);
      if (a === undefined || b === undefined) continue;
      gained += Math.max(0, b - a);
      if (a > 0) growth.push(((b - a) / a) * 100);
    }
    const s = bySector.get(sector);
    out.push({
      day,
      sector,
      repos: list.length,
      stars_measured: growth.length,
      stars_gained: gained,
      median_growth: growth.length >= MIN_MEASURED ? median(growth) : null,
      median_momentum: s ? s.median : null,
      breakout: s ? s.signals.BREAKOUT : null,
      climbing: s ? s.signals.CLIMBING : null,
      steady: s ? s.signals.STEADY : null,
      cooling: s ? s.signals.COOLING : null,
      source: s ? "daily" : "backfill",
    });
  }
  return out;
}

// ---- Chart ----

export const HISTORY_METRICS = ["gained", "growth", "momentum", "rising"] as const;
export type HistoryMetric = (typeof HISTORY_METRICS)[number];

/** Metrics only known from days recorded at their close. */
export const CLOSE_ONLY: ReadonlySet<HistoryMetric> = new Set(["momentum", "rising"]);

export function historyValue(r: SectorDayRow, m: HistoryMetric): number | null {
  if (m === "gained") return r.stars_measured > 0 ? r.stars_gained : null;
  if (m === "growth") return r.median_growth;
  if (m === "momentum") return r.median_momentum;
  if (r.breakout === null || r.climbing === null || r.repos === 0) return null;
  return ((r.breakout + r.climbing) / r.repos) * 100;
}

export type HistoryPoint = { day: string; value: number | null; row: SectorDayRow | null };

/** Every day from the first to the last recorded, so a missing day shows as a gap. */
export function historyDays(rows: SectorDayRow[]): string[] {
  if (rows.length === 0) return [];
  let first = rows[0]!.day;
  let last = first;
  for (const r of rows) {
    if (r.day < first) first = r.day;
    if (r.day > last) last = r.day;
  }
  const out: string[] = [];
  for (let d = first; d <= last && out.length <= HISTORY_DAYS; d = addDays(d, 1)) out.push(d);
  return out;
}

export function series(
  rows: SectorDayRow[],
  sector: string,
  metric: HistoryMetric,
  days: string[],
): HistoryPoint[] {
  const byDay = new Map(rows.filter((r) => r.sector === sector).map((r) => [r.day, r]));
  return days.map((day) => {
    const row = byDay.get(day) ?? null;
    return { day, value: row ? historyValue(row, metric) : null, row };
  });
}

/** Without a pick, the sectors that gained the most stars over the last 7 recorded days. */
export function defaultSectors(rows: SectorDayRow[], n: number): string[] {
  const days = historyDays(rows).slice(-7);
  const from = days[0] ?? "";
  const total = new Map<string, number>();
  for (const r of rows) {
    if (r.day < from) continue;
    total.set(r.sector, (total.get(r.sector) ?? 0) + r.stars_gained);
  }
  return [...total.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([s]) => s);
}

/** The first day with a value for a close-only metric, or null when none has one yet. */
export function firstCloseDay(rows: SectorDayRow[]): string | null {
  let first: string | null = null;
  for (const r of rows)
    if (r.source === "daily" && (first === null || r.day < first)) first = r.day;
  return first;
}

// ---- One sector's own history ----

/** Each half of the comparison is this many recorded days. */
export const TREND_WINDOW = 7;
/** A half needs at least this many days with a median growth reading to be compared. */
export const TREND_MIN_DAYS = 5;
/** The typical repo's growth must move by at least this share to count as faster or slower. */
export const TREND_CHANGE = 0.2;
/**
 * Below this median growth (percent a day) the typical repo is barely moving, and a ratio of two
 * tiny numbers would call 0.006% to 0.011% "speeding up". Both weeks under it read as quiet.
 */
export const TREND_QUIET = 0.02;

export type TrendHalf = {
  from: string;
  to: string;
  /** Stars the sector's measured repos gained over the half. */
  gained: number;
  /** The most repos measured on one day of the half, for scale. */
  measured: number;
  /** Median of the half's daily median growth, in percent per day. Null with too few days. */
  growth: number | null;
};

export type SectorTrend = {
  /** Days with a row for this sector. */
  recorded: number;
  last: TrendHalf | null;
  prev: TrendHalf | null;
  /** Faster, steady or slower, judged on the typical repo's growth so a bigger catalogue can't fake it. */
  verdict: "faster" | "steady" | "slower" | "quiet" | null;
  /** This sector's share of every sector's stars gained over the last half, in percent. */
  share: number | null;
};

function half(rows: SectorDayRow[], days: string[]): TrendHalf | null {
  if (days.length < TREND_WINDOW) return null;
  const set = new Set(days);
  const mine = rows.filter((r) => set.has(r.day));
  const growth = mine.map((r) => r.median_growth).filter((g): g is number => g !== null);
  return {
    from: days[0]!,
    to: days[days.length - 1]!,
    gained: mine.reduce((s, r) => s + (r.stars_measured > 0 ? r.stars_gained : 0), 0),
    measured: mine.reduce((m, r) => Math.max(m, r.stars_measured), 0),
    growth: growth.length >= TREND_MIN_DAYS ? median(growth) : null,
  };
}

/**
 * The last TREND_WINDOW recorded days against the TREND_WINDOW before them, for one sector.
 * `all` is every sector's rows, so the share counts the whole catalogue.
 */
export function sectorTrend(all: SectorDayRow[], sector: string): SectorTrend {
  const rows = all.filter((r) => r.sector === sector);
  const days = historyDays(all);
  const lastDays = days.slice(-TREND_WINDOW);
  const prevDays = days.slice(-2 * TREND_WINDOW, -TREND_WINDOW);
  const last = half(rows, lastDays);
  const prev = half(rows, prevDays);
  let verdict: SectorTrend["verdict"] = null;
  if (last?.growth != null && prev?.growth != null) {
    const a = last.growth;
    const b = prev.growth;
    if (a < TREND_QUIET && b < TREND_QUIET) verdict = "quiet";
    else if (b < TREND_QUIET) verdict = "faster";
    else {
      const ratio = a / b;
      verdict =
        ratio >= 1 + TREND_CHANGE ? "faster" : ratio <= 1 - TREND_CHANGE ? "slower" : "steady";
    }
  }
  let share: number | null = null;
  if (last) {
    const from = last.from;
    const to = last.to;
    const total = all
      .filter((r) => r.day >= from && r.day <= to && r.stars_measured > 0)
      .reduce((s, r) => s + r.stars_gained, 0);
    share = total > 0 ? (last.gained / total) * 100 : null;
  }
  return { recorded: rows.length, last, prev, verdict, share };
}

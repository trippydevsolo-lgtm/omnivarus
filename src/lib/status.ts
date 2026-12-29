// Public status page: turns Sentry's uptime and error-count answers into a few plain numbers.
// Pure and tested. Only counts leave Sentry: never an error message, a page path or anything about a visitor.
import { QDAY_LIBRARIES, RESCAN_DAYS } from "./qday";

export const SENTRY_ORG = "omnivarus";
export const SENTRY_PROJECT = "omnivarus";
export const SENTRY_REGION = "https://us.sentry.io";
/** The five-minute check on https://omnivarus.dev/. */
export const UPTIME_MONITOR_ID = "11334441";
export const STATUS_CACHE_MS = 5 * 60 * 1000;
export const UPTIME_WINDOWS = ["24h", "7d", "30d"] as const;
export type UptimeWindow = (typeof UPTIME_WINDOWS)[number];

export type Overall = "up" | "down" | "unknown";
/** How many UTC days the uptime bars cover. Days before the check existed show as no data. */
export const BAR_DAYS = 90;
export type DayState = "up" | "partial" | "down" | "none";
export type DayBar = { day: string; state: DayState; pct: number | null };
export type ResponseTimes = {
  /** Middle and slow-end (95th percentile) answer time of passing checks, in ms. */
  p50: number;
  p95: number;
  checks: number;
  /** Answer times of the latest passing checks, oldest first, for the small chart. */
  recent: number[];
};
export type Health = "ok" | "slow" | "down" | "unknown";
export type Component = {
  id: "site" | "data" | "scans" | "record" | "github";
  health: Health;
  /** When this part last did its work, if it has a time. */
  at: string | null;
  /** Q-Day only: libraries due for their weekly rescan (or never scanned). */
  due?: number;
  /** Q-Day only: closed days sector history still has to record; scans wait while it does. */
  historyDays?: number;
  /** GitHub only: share of the hourly allowance left, 0 to 100, summed across the limits we watch. */
  headroom?: number | null;
};
export type StatusView = {
  connected: boolean;
  overall: Overall;
  components: Component[];
  days: DayBar[];
  response: ResponseTimes | null;
  /** Percent of checks that passed, per window; null when Sentry had no checks for it. */
  uptime: Record<UptimeWindow, number | null>;
  /** Errors Sentry accepted per UTC day, oldest first. */
  errorsByDay: { day: string; count: number }[];
  checkedAt: string;
};

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Sentry reports the monitor's state as "ok"/"failed" or as 1/2. */
export function overallFrom(uptimeStatus: unknown): Overall {
  if (uptimeStatus === "ok" || uptimeStatus === 1) return "up";
  if (uptimeStatus === "failed" || uptimeStatus === "down" || uptimeStatus === 2) return "down";
  return "unknown";
}

/** Reads the uptime summary, whether it comes keyed by monitor id or as one flat object. */
export function uptimePercent(summary: unknown, id = UPTIME_MONITOR_ID): number | null {
  if (!summary || typeof summary !== "object") return null;
  const o = summary as Record<string, unknown>;
  const s = (o[id] && typeof o[id] === "object" ? o[id] : o) as Record<string, unknown>;
  const total = num(s["totalChecks"]);
  const missed = num(s["missedWindowChecks"]);
  const counted = total - missed;
  if (counted <= 0) return null;
  const bad = Math.max(num(s["failedChecks"]), num(s["downtimeChecks"]));
  const pct = ((counted - Math.min(bad, counted)) / counted) * 100;
  return Math.floor(pct * 100) / 100;
}

/** Reads Sentry's stats_v2 answer into one count per day. */
export function errorsByDay(stats: unknown): { day: string; count: number }[] {
  if (!stats || typeof stats !== "object") return [];
  const o = stats as { intervals?: unknown; groups?: unknown };
  const intervals = Array.isArray(o.intervals) ? o.intervals : [];
  const groups = Array.isArray(o.groups) ? o.groups : [];
  return intervals.map((iv, i) => ({
    day: String(iv).slice(0, 10),
    count: groups.reduce((sum: number, g) => {
      const series = (g as { series?: Record<string, unknown> }).series?.["sum(quantity)"];
      return sum + (Array.isArray(series) ? num(series[i]) : 0);
    }, 0),
  }));
}

export function offlineView(now: Date): StatusView {
  return {
    connected: false,
    overall: "unknown",
    components: [],
    days: [],
    response: null,
    uptime: { "24h": null, "7d": null, "30d": null },
    errorsByDay: [],
    checkedAt: now.toISOString(),
  };
}

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function tsMs(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v < 1e12 ? v * 1000 : v;
  if (typeof v === "string") {
    const t = Date.parse(v);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

/**
 * Sentry's daily uptime stats into one bar per UTC day for the last BAR_DAYS days, oldest first.
 * Accepts the answer keyed by monitor id or as a bare list of [time, counts]. A day with no
 * counted checks is "none": we never paint a day green we didn't measure.
 */
export function uptimeDays(
  stats: unknown,
  now: Date,
  id = UPTIME_MONITOR_ID,
  days = BAR_DAYS,
): DayBar[] {
  const byDay = new Map<string, { ok: number; bad: number }>();
  const o = stats && typeof stats === "object" ? (stats as Record<string, unknown>) : null;
  const rows = Array.isArray(stats) ? stats : o && Array.isArray(o[id]) ? (o[id] as unknown[]) : [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const t = tsMs(row[0]);
    const c = row[1] && typeof row[1] === "object" ? (row[1] as Record<string, unknown>) : null;
    if (t === null || !c) continue;
    const k = dayKey(t);
    const prev = byDay.get(k) ?? { ok: 0, bad: 0 };
    prev.ok += num(c["success"]);
    prev.bad += num(c["failure"]) + num(c["failure_incident"]);
    byDay.set(k, prev);
  }
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const out: DayBar[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = dayKey(today - i * 86_400_000);
    const d = byDay.get(day);
    const total = d ? d.ok + d.bad : 0;
    if (!d || total <= 0) {
      out.push({ day, state: "none", pct: null });
      continue;
    }
    const pct = Math.floor((d.ok / total) * 10000) / 100;
    out.push({ day, state: d.bad === 0 ? "up" : pct >= 95 ? "partial" : "down", pct });
  }
  return out;
}

/** Answer times from Sentry's recent checks. Failed checks are left out: they time out, not answer. */
export function responseTimes(checks: unknown, keep = 48): ResponseTimes | null {
  const list = Array.isArray(checks)
    ? checks
    : checks && typeof checks === "object" && Array.isArray((checks as { data?: unknown }).data)
      ? ((checks as { data: unknown[] }).data as unknown[])
      : [];
  const rows: { t: number; ms: number }[] = [];
  for (const c of list) {
    if (!c || typeof c !== "object") continue;
    const r = c as Record<string, unknown>;
    const status = r["checkStatus"] ?? r["status"];
    const ms = r["durationMs"];
    const t = tsMs(r["timestamp"] ?? r["time"] ?? r["scheduledCheckTime"]);
    if (status !== "success" || typeof ms !== "number" || !(ms >= 0) || t === null) continue;
    rows.push({ t, ms });
  }
  if (rows.length === 0) return null;
  rows.sort((a, b) => a.t - b.t);
  const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
  const at = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)] ?? 0;
  return {
    p50: Math.round(at(0.5)),
    p95: Math.round(at(0.95)),
    checks: rows.length,
    recent: rows.slice(-keep).map((r) => Math.round(r.ms)),
  };
}

/** The newest Q-Day scan time, for the "last ran" note. */
export function newestScan(rows: { scanned_at: string }[]): string | null {
  let best: string | null = null;
  for (const r of rows)
    if (!best || Date.parse(r.scanned_at) > Date.parse(best)) best = r.scanned_at;
  return best;
}

/**
 * Q-Day health from the scan queue, not from the newest scan. Once every library has a reading
 * under RESCAN_DAYS old, the job rightly has nothing to scan, so a quiet few hours is normal.
 * It runs late when a library is overdue for its rescan (6 h grace), stops after 24 h overdue,
 * and a library that has never been scanned keeps it at Running late.
 */
export function scanQueueHealth(
  rows: { full_name: string; scanned_at: string }[],
  now: Date,
): Health {
  const at = new Map(rows.map((r) => [r.full_name.toLowerCase(), Date.parse(r.scanned_at)]));
  const [slow, down] = FRESH_HOURS.scans;
  let worst = -Infinity;
  let missing = false;
  for (const l of QDAY_LIBRARIES) {
    const t = at.get(l.repo.toLowerCase());
    if (t === undefined || Number.isNaN(t)) {
      missing = true;
      continue;
    }
    worst = Math.max(worst, (now.getTime() - t) / 3_600_000 - RESCAN_DAYS * 24);
  }
  if (worst > down) return "down";
  if (worst > slow || missing) return "slow";
  return "ok";
}

/** Libraries with no reading or one over RESCAN_DAYS old: the scans still owed, one per tick. */
export function scansDue(rows: { full_name: string; scanned_at: string }[], now: Date): number {
  const at = new Map(rows.map((r) => [r.full_name.toLowerCase(), Date.parse(r.scanned_at)]));
  return QDAY_LIBRARIES.filter((l) => {
    const t = at.get(l.repo.toLowerCase());
    return t === undefined || Number.isNaN(t) || now.getTime() - t > RESCAN_DAYS * 86_400_000;
  }).length;
}

/** How old a part's last run may be before it shows Slow, then Down. In hours. */
export const FRESH_HOURS: Record<"data" | "scans" | "record", [number, number]> = {
  data: [2, 6],
  scans: [6, 24],
  record: [26, 50],
};

export function freshness(at: string | null, part: keyof typeof FRESH_HOURS, now: Date): Health {
  const t = at ? Date.parse(at) : NaN;
  if (Number.isNaN(t)) return "unknown";
  const hours = (now.getTime() - t) / 3_600_000;
  const [slow, down] = FRESH_HOURS[part];
  return hours <= slow ? "ok" : hours <= down ? "slow" : "down";
}

/** One headroom figure from GitHub's limits: share left of everything we watch, never the raw counts. */
export function githubHeadroom(buckets: { limit: number; remaining: number }[]): {
  health: Health;
  headroom: number | null;
} {
  if (buckets.length === 0) return { health: "unknown", headroom: null };
  const limit = buckets.reduce((s, b) => s + b.limit, 0);
  const left = buckets.reduce((s, b) => s + Math.max(0, b.remaining), 0);
  const headroom = limit > 0 ? Math.floor((left / limit) * 100) : null;
  const anyOut = buckets.some((b) => b.remaining <= 0);
  const anyLow = buckets.some((b) => b.remaining / b.limit < 0.2);
  return { health: anyOut ? "down" : anyLow ? "slow" : "ok", headroom };
}

export const siteHealth = (o: Overall): Health =>
  o === "up" ? "ok" : o === "down" ? "down" : "unknown";

// Public status page: turns Sentry's uptime and error-count answers into a few plain numbers.
// Pure and tested. Only counts leave Sentry: never an error message, a page path or anything about a visitor.
export const SENTRY_ORG = "omnivarus";
export const SENTRY_PROJECT = "omnivarus";
export const SENTRY_REGION = "https://us.sentry.io";
/** The five-minute check on https://omnivarus.dev/. */
export const UPTIME_MONITOR_ID = "11334441";
export const STATUS_CACHE_MS = 5 * 60 * 1000;
export const UPTIME_WINDOWS = ["24h", "7d", "30d"] as const;
export type UptimeWindow = (typeof UPTIME_WINDOWS)[number];

export type Overall = "up" | "down" | "unknown";
export type StatusView = {
  connected: boolean;
  overall: Overall;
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
    uptime: { "24h": null, "7d": null, "30d": null },
    errorsByDay: [],
    checkedAt: now.toISOString(),
  };
}

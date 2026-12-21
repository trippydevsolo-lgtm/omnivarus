import {
  SENTRY_ORG,
  SENTRY_PROJECT,
  SENTRY_REGION,
  STATUS_CACHE_MS,
  UPTIME_MONITOR_ID,
  UPTIME_WINDOWS,
  errorsByDay,
  offlineView,
  overallFrom,
  uptimePercent,
  type StatusView,
} from "./status";

let cache: { at: number; view: StatusView } | null = null;

async function get(path: string, token: string): Promise<unknown> {
  const res = await fetch(`${SENTRY_REGION}/api/0${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Sentry ${res.status}`);
  return res.json();
}

/**
 * Status for the public page, cached five minutes so visitors never cost more than a few Sentry
 * calls. Needs SENTRY_STATUS_TOKEN, a read-only Sentry token entered as a project secret.
 */
export async function loadStatus(): Promise<StatusView> {
  const now = Date.now();
  if (cache && now - cache.at < STATUS_CACHE_MS) return cache.view;
  const token = process.env["SENTRY_STATUS_TOKEN"];
  if (!token) return offlineView(new Date(now));

  const settled = await Promise.allSettled([
    get(`/projects/${SENTRY_ORG}/${SENTRY_PROJECT}/uptime/${UPTIME_MONITOR_ID}/`, token),
    ...UPTIME_WINDOWS.map((w) =>
      get(
        `/organizations/${SENTRY_ORG}/uptime-summary/?uptimeDetectorId=${UPTIME_MONITOR_ID}&statsPeriod=${w}`,
        token,
      ),
    ),
    get(
      `/organizations/${SENTRY_ORG}/stats_v2/?field=sum(quantity)&category=error&outcome=accepted&interval=1d&statsPeriod=14d`,
      token,
    ),
  ]);
  const val = (i: number) => {
    const r = settled[i];
    return r?.status === "fulfilled" ? r.value : null;
  };
  if (settled.every((r) => r.status === "rejected")) {
    console.error("status: Sentry unreachable");
    return offlineView(new Date(now));
  }
  const detector = val(0) as { uptimeStatus?: unknown } | null;
  const view: StatusView = {
    connected: true,
    overall: overallFrom(detector?.uptimeStatus),
    uptime: {
      "24h": uptimePercent(val(1)),
      "7d": uptimePercent(val(2)),
      "30d": uptimePercent(val(3)),
    },
    errorsByDay: errorsByDay(val(4)),
    checkedAt: new Date(now).toISOString(),
  };
  cache = { at: now, view };
  return view;
}

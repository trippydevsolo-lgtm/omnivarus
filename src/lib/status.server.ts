import { publicDb } from "./radar.server";
import { mark } from "./server-timing";
import { daysToRecord, fillFrom, utcDay } from "./sector-history";
import { snapshotGet } from "./page-snapshots.server";
import { readGithubRateLimit } from "./rate-limit.server";
import {
  BAR_DAYS,
  SENTRY_ORG,
  SENTRY_PROJECT,
  SENTRY_REGION,
  STATUS_CACHE_MS,
  UPTIME_MONITOR_ID,
  UPTIME_WINDOWS,
  errorsByDay,
  freshness,
  scansDue,
  newestScan,
  githubHeadroom,
  offlineView,
  overallFrom,
  responseTimes,
  scanQueueHealth,
  siteHealth,
  uptimeDays,
  uptimePercent,
  type Component,
  type StatusView,
} from "./status";

let cache: { at: number; view: StatusView } | null = null;

async function get(path: string, token: string, timeoutMs = 5000): Promise<unknown> {
  const res = await fetch(`${SENTRY_REGION}/api/0${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // Only the path and status code: never the token or a response body.
    console.warn(`status: Sentry ${res.status} for ${path.split("?")[0]}`);
    throw new Error(`Sentry ${res.status}`);
  }
  return res.json();
}

/**
 * Daily uptime counts. This endpoint ignores statsPeriod and reads its window from `since` and
 * `until` (Unix seconds), defaulting to one day minus a second, which Sentry rejects for daily
 * buckets. So we pass the window ourselves: from the start of the oldest UTC day to now. Ninety
 * days is a heavier query, so it gets more time; if it fails we ask for 30 days.
 */
async function dayStats(token: string, now: Date): Promise<unknown> {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const until = Math.floor(now.getTime() / 1000);
  const path = (days: number) => {
    const since = Math.floor((today - (days - 1) * 86_400_000) / 1000);
    return `/organizations/${SENTRY_ORG}/uptime-stats/?uptimeDetectorId=${UPTIME_MONITOR_ID}&since=${since}&until=${until}&resolution=1d`;
  };
  try {
    return await get(path(BAR_DAYS), token, 9000);
  } catch (e) {
    console.warn(`status: ${BAR_DAYS}-day uptime bars failed (${String(e)}), trying 30 days`);
    return get(path(30), token, 6000);
  }
}

type Rows<T> = PromiseSettledResult<{ data: T[] | null; error: unknown }>;

/** Closed days sector history still has to record, or undefined when either read failed. */
function historyLeft(
  days: Rows<{ day: string }>,
  first: Rows<{ taken_at: string }>,
  now: Date,
): number | undefined {
  if (days.status !== "fulfilled" || days.value.error) return undefined;
  if (first.status !== "fulfilled" || first.value.error) return undefined;
  const firstAt = first.value.data?.[0]?.taken_at;
  return daysToRecord(
    new Set((days.value.data ?? []).map((r) => r.day)),
    firstAt ? utcDay(Date.parse(firstAt)) : null,
    now.getTime(),
  );
}

const withHistory = (n: number | undefined) => (n === undefined ? {} : { historyDays: n });

/** Last run of each of our own jobs, from tables anyone can already read. Never throws. */
async function ownParts(now: Date): Promise<Component[]> {
  const db = publicDb();
  const [state, scan, ledger, rate, days, first] = await Promise.allSettled([
    db.from("radar_state").select("refreshed_at").eq("id", 1).maybeSingle(),
    db.from("pq_scans").select("full_name, scanned_at").limit(2000),
    db
      .from("calls_ledger")
      .select("published_at")
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    readGithubRateLimit(),
    // Q-Day scans wait while sector history records a day, so Status can say why they're quiet.
    db.from("sector_daily").select("day").gte("day", fillFrom(now.getTime())).range(0, 999),
    db.from("repo_snapshots").select("taken_at").order("taken_at", { ascending: true }).limit(1),
  ]);
  const time = (
    r: PromiseSettledResult<{ data: Record<string, unknown> | null; error: unknown }>,
    key: string,
  ): string | null => {
    if (r.status !== "fulfilled" || r.value.error || !r.value.data) return null;
    const v = r.value.data[key];
    return typeof v === "string" ? v : null;
  };
  const dataAt = time(state, "refreshed_at");
  const scans = scan.status === "fulfilled" && !scan.value.error ? (scan.value.data ?? []) : null;
  const scanAt = scans ? newestScan(scans) : null;
  const recordAt = time(ledger, "published_at");
  const gh = githubHeadroom(rate.status === "fulfilled" ? rate.value.buckets : []);
  return [
    { id: "data", health: freshness(dataAt, "data", now), at: dataAt },
    {
      id: "scans",
      health: scans ? scanQueueHealth(scans, now) : "unknown",
      at: scanAt,
      ...(scans ? { due: scansDue(scans, now) } : {}),
      ...withHistory(historyLeft(days, first, now)),
    },
    { id: "record", health: freshness(recordAt, "record", now), at: recordAt },
    {
      id: "github",
      health: gh.health,
      at: rate.status === "fulfilled" ? rate.value.checkedAt : null,
      headroom: gh.headroom,
    },
  ];
}

/**
 * Status for the public page, cached five minutes per worker so visitors never cost more than a
 * few Sentry, database and GitHub reads (GitHub's /rate_limit is free). Sentry parts need
 * SENTRY_STATUS_TOKEN, a read-only token entered as a project secret; without it the page still
 * shows our own jobs.
 */
export async function loadStatus(): Promise<StatusView> {
  if (cache && Date.now() - cache.at < STATUS_CACHE_MS) {
    mark("mem", 0, "status");
    return cache.view;
  }
  // Saved in the database by the hourly tick, so most visitors skip the Sentry round trips.
  const view = await snapshotGet(STATUS_SNAPSHOT_KEY, STATUS_SNAPSHOT_MAX_AGE_MS, buildStatus);
  cache = { at: Date.now(), view };
  return view;
}

export const STATUS_SNAPSHOT_KEY = "status:v1";
/** A saved Status older than this is rebuilt by the visitor (the tick normally refreshes it every few minutes). */
const STATUS_SNAPSHOT_MAX_AGE_MS = 10 * 60 * 1000;

export async function buildStatus(): Promise<StatusView> {
  const nowMs = Date.now();
  const now = new Date(nowMs);
  const token = process.env["SENTRY_STATUS_TOKEN"];
  const partsP = ownParts(now);

  if (!token) {
    const view: StatusView = { ...offlineView(now), components: await partsP };
    cache = { at: nowMs, view };
    return view;
  }

  const monitor = `/projects/${SENTRY_ORG}/${SENTRY_PROJECT}/uptime/${UPTIME_MONITOR_ID}`;
  const settled = await Promise.allSettled([
    get(`${monitor}/`, token),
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
    dayStats(token, now),
    get(`${monitor}/checks/?statsPeriod=24h&per_page=100`, token),
  ]);
  const val = (i: number) => {
    const r = settled[i];
    return r?.status === "fulfilled" ? r.value : null;
  };
  const parts = await partsP;
  if (settled.every((r) => r.status === "rejected")) {
    console.error("status: Sentry unreachable");
    const view: StatusView = { ...offlineView(now), components: parts };
    cache = { at: nowMs, view };
    return view;
  }
  const detector = val(0) as { uptimeStatus?: unknown } | null;
  const overall = overallFrom(detector?.uptimeStatus);
  const view: StatusView = {
    connected: true,
    overall,
    components: [{ id: "site", health: siteHealth(overall), at: now.toISOString() }, ...parts],
    days: uptimeDays(val(5), now),
    response: responseTimes(val(6)),
    uptime: {
      "24h": uptimePercent(val(1)),
      "7d": uptimePercent(val(2)),
      "30d": uptimePercent(val(3)),
    },
    errorsByDay: errorsByDay(val(4)),
    checkedAt: now.toISOString(),
  };
  cache = { at: nowMs, view };
  return view;
}

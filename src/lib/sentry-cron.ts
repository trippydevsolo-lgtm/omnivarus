// One Sentry cron monitor for the hourly jobs. The repo has no Sentry SDK: check-ins go through
// the same hand-written envelope sender as error reports. A check-in failure must never break a tick.
import { GUARD_PART } from "./job-plan";
import { captureCheckIn, newCheckInId, type CheckIn, type MonitorConfig } from "./sentry";

/** Sentry free quota is one cron monitor. This is that monitor. */
export const HOURLY_JOBS_SLUG = "hourly-jobs";

/**
 * The malware-guard readings tick (part 6) is the hourly heartbeat: `20 * * * *`.
 * Readings parts run at minutes 2, 5, 8, 11, 14, 17, 20 and 23; signals at 25.
 */
export const HOURLY_JOBS_SCHEDULE = "20 * * * *";

/**
 * Guard tick budget is 8 s (`GUARD_TICK_BUDGET_MS`); the host stops background work about 10 s
 * after the reply. Sentry stores margin and runtime as whole minutes, and 1 is the smallest
 * runtime that still covers that window. One missed minute of grace covers scheduler jitter.
 */
export const HOURLY_JOBS_CHECKIN_MARGIN_MIN = 1;
export const HOURLY_JOBS_MAX_RUNTIME_MIN = 1;

export const HOURLY_JOBS_MONITOR: MonitorConfig = {
  schedule: { type: "crontab", value: HOURLY_JOBS_SCHEDULE },
  checkin_margin: HOURLY_JOBS_CHECKIN_MARGIN_MIN,
  max_runtime: HOURLY_JOBS_MAX_RUNTIME_MIN,
  timezone: "UTC",
  failure_issue_threshold: 2,
  recovery_threshold: 1,
};

const CHECKIN_WAIT_MS = 2000;

export type CheckInSend = (checkIn: CheckIn) => Promise<unknown> | unknown;

export function isGuardTick(job: string, part: number): boolean {
  return job === "readings" && part === GUARD_PART;
}

/** Production hosts, including the Lovable project host the managed cron posts to. */
export function shouldSendHourlyCheckIn(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return (
      host === "omnivarus.dev" ||
      host === "www.omnivarus.dev" ||
      host === "repo-radar-discovery.lovable.app" ||
      (host.startsWith("project--") && host.endsWith(".lovable.app"))
    );
  } catch {
    return false;
  }
}

async function sendQuietly(send: CheckInSend, checkIn: CheckIn): Promise<void> {
  try {
    const sent = send(checkIn);
    if (sent && typeof (sent as Promise<unknown>).then === "function") {
      await Promise.race([
        sent as Promise<unknown>,
        new Promise((resolve) => setTimeout(resolve, CHECKIN_WAIT_MS)),
      ]);
    }
  } catch {
    // A check-in must never break the tick.
  }
}

export type HourlyCheckInOpts<T> = {
  send?: CheckInSend;
  enabled?: boolean;
  failed?: (result: T) => boolean;
};

/**
 * Reports in_progress, then ok or error, around one guard-tick run.
 * Check-in errors are swallowed. The original result or throw is preserved.
 */
export async function withHourlyJobsCheckIn<T>(
  run: () => Promise<T>,
  opts: HourlyCheckInOpts<T> = {},
): Promise<T> {
  if (opts.enabled === false) return run();
  const send = opts.send ?? captureCheckIn;
  const checkInId = newCheckInId();
  const started = Date.now();
  await sendQuietly(send, {
    check_in_id: checkInId,
    monitor_slug: HOURLY_JOBS_SLUG,
    status: "in_progress",
    environment: "production",
    monitor_config: HOURLY_JOBS_MONITOR,
  });
  try {
    const result = await run();
    const failed = opts.failed?.(result) === true;
    await sendQuietly(send, {
      check_in_id: checkInId,
      monitor_slug: HOURLY_JOBS_SLUG,
      status: failed ? "error" : "ok",
      duration: (Date.now() - started) / 1000,
      environment: "production",
    });
    return result;
  } catch (error) {
    await sendQuietly(send, {
      check_in_id: checkInId,
      monitor_slug: HOURLY_JOBS_SLUG,
      status: "error",
      duration: (Date.now() - started) / 1000,
      environment: "production",
    });
    throw error;
  }
}

/** Guard tick only: wrap the hourly run. Other ticks pass through unchanged. */
export async function runTickWithHourlyCheckIn<T>(
  job: string,
  part: number,
  url: string,
  run: () => Promise<T>,
  failed?: (result: T) => boolean,
): Promise<T> {
  if (!isGuardTick(job, part)) return run();
  return withHourlyJobsCheckIn(run, {
    enabled: shouldSendHourlyCheckIn(url),
    ...(failed ? { failed } : {}),
  });
}

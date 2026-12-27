import { afterEach, describe, expect, it, vi } from "vitest";

import { GUARD_PART } from "@/lib/job-plan";
import {
  HOURLY_JOBS_MONITOR,
  HOURLY_JOBS_SCHEDULE,
  HOURLY_JOBS_SLUG,
  isGuardTick,
  runTickWithHourlyCheckIn,
  shouldSendHourlyCheckIn,
  withHourlyJobsCheckIn,
} from "@/lib/sentry-cron";
import type { CheckIn } from "@/lib/sentry";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("hourly-jobs Sentry cron check-in", () => {
  it("uses one monitor, the guard tick crontab, and a 5 minute check-in margin", () => {
    expect(HOURLY_JOBS_SLUG).toBe("hourly-jobs");
    expect(HOURLY_JOBS_SCHEDULE).toBe("20 * * * *");
    expect(HOURLY_JOBS_MONITOR.schedule).toEqual({ type: "crontab", value: "20 * * * *" });
    expect(HOURLY_JOBS_MONITOR.checkin_margin).toBe(5);
    expect(HOURLY_JOBS_MONITOR.max_runtime).toBe(1);
    expect(HOURLY_JOBS_MONITOR.failure_issue_threshold).toBe(2);
    expect(HOURLY_JOBS_MONITOR.recovery_threshold).toBe(1);
    expect(HOURLY_JOBS_MONITOR.timezone).toBe("UTC");
    expect(isGuardTick("readings", GUARD_PART)).toBe(true);
    expect(isGuardTick("readings", 0)).toBe(false);
    expect(isGuardTick("signals", GUARD_PART)).toBe(false);
  });

  it("runs the job first, then sends one ok check-in with duration and upsert config", async () => {
    const sent: CheckIn[] = [];
    let ran = false;
    const result = await withHourlyJobsCheckIn(
      async () => {
        ran = true;
        expect(sent).toHaveLength(0);
        return { ok: true };
      },
      {
        send: (c) => {
          expect(ran).toBe(true);
          sent.push(c);
        },
      },
    );
    expect(result).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.status).toBe("ok");
    expect(sent[0]?.monitor_slug).toBe("hourly-jobs");
    expect(sent[0]?.monitor_config).toEqual(HOURLY_JOBS_MONITOR);
    expect(typeof sent[0]?.duration).toBe("number");
    expect(sent[0]?.duration).toBeGreaterThanOrEqual(0);
  });

  it("sends one error check-in after a throw and preserves the original error", async () => {
    const sent: CheckIn[] = [];
    const boom = new Error("guard failed");
    await expect(
      withHourlyJobsCheckIn(
        async () => {
          throw boom;
        },
        {
          send: (c) => {
            sent.push(c);
          },
        },
      ),
    ).rejects.toBe(boom);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.status).toBe("error");
    expect(sent[0]?.monitor_config).toEqual(HOURLY_JOBS_MONITOR);
    expect(typeof sent[0]?.duration).toBe("number");
  });

  it("marks error when the tick result lists a failed step, and still returns that result", async () => {
    const sent: CheckIn[] = [];
    const result = await withHourlyJobsCheckIn(async () => ({ failed: ["guard"] }), {
      send: (c) => {
        sent.push(c);
      },
      failed: (r) => r.failed.length > 0,
    });
    expect(result).toEqual({ failed: ["guard"] });
    expect(sent.map((c) => c.status)).toEqual(["error"]);
  });

  it("never breaks the tick when the post-run check-in throws", async () => {
    const result = await withHourlyJobsCheckIn(async () => "ran", {
      send: () => {
        throw new Error("sentry down");
      },
    });
    expect(result).toBe("ran");
  });

  it("never breaks the tick when fetch itself rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network");
      }),
    );
    await expect(withHourlyJobsCheckIn(async () => 7)).resolves.toBe(7);
  });

  it("does not check in on any tick other than the guard tick", async () => {
    const fetchMock = vi.fn(async () => new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    const result = await runTickWithHourlyCheckIn(
      "readings",
      0,
      "https://omnivarus.dev/api/public/jobs/tick",
      async () => "readings",
    );
    expect(result).toBe("readings");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(shouldSendHourlyCheckIn("https://omnivarus.dev/api/public/jobs/tick")).toBe(true);
    expect(
      shouldSendHourlyCheckIn(
        "https://project--a0994432-27ac-4b9b-b554-f5efb4b61053.lovable.app/api/public/jobs/tick",
      ),
    ).toBe(true);
    expect(shouldSendHourlyCheckIn("http://localhost:3000/api/public/jobs/tick")).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUARD_BUDGET_MS } from "@/lib/early.server";
import { GUARD_PART } from "@/lib/job-plan";
import {
  backupLedger,
  ledgerBackupDue,
  LEDGER_PUBLISH_TIMEOUT_MS,
  peekLedgerBackup,
  withLedgerTimeout,
  type LedgerBackupDeps,
  type LedgerPublishResult,
} from "@/lib/ledger-backup";

const published = (day: string): LedgerPublishResult => ({
  status: "published",
  day,
  calls: 2,
  root: "a".repeat(64),
  url: "https://github.com/x/file",
});

function deps(
  over: Partial<LedgerBackupDeps> & { at: string; today?: boolean },
): LedgerBackupDeps & {
  publish: ReturnType<typeof vi.fn>;
  hasToday: ReturnType<typeof vi.fn>;
} {
  const hasToday = vi.fn(async () => over.today ?? false);
  const publish = vi.fn(async () => published(over.at.slice(0, 10)));
  return {
    now: () => new Date(over.at),
    hasToday: over.hasToday ?? hasToday,
    publish: over.publish ?? publish,
    log: over.log ?? (() => {}),
  } as LedgerBackupDeps & {
    publish: ReturnType<typeof vi.fn>;
    hasToday: ReturnType<typeof vi.fn>;
  };
}

describe("hourly Calls fingerprint backup", () => {
  it("does nothing before 02:00 UTC, even when today's row is missing", async () => {
    const d = deps({ at: "2026-12-27T01:59:59.000Z", today: false });
    expect(ledgerBackupDue(new Date("2026-12-27T01:59:59.000Z"))).toBe(false);
    expect(await backupLedger(d)).toEqual({ status: "waiting", day: "2026-12-27" });
    expect(d.hasToday).not.toHaveBeenCalled();
    expect(d.publish).not.toHaveBeenCalled();
  });

  it("returns at once when today's row exists, with no publish", async () => {
    const d = deps({ at: "2026-12-27T02:00:00.000Z", today: true });
    expect(await backupLedger(d)).toEqual({ status: "already-published", day: "2026-12-27" });
    expect(d.hasToday).toHaveBeenCalledTimes(1);
    expect(d.hasToday).toHaveBeenCalledWith("2026-12-27");
    expect(d.publish).not.toHaveBeenCalled();
  });

  it("publishes once when today's row is missing at or after 02:00 UTC", async () => {
    const log = vi.fn();
    const d = deps({ at: "2026-12-27T02:00:00.000Z", today: false, log });
    expect(ledgerBackupDue(new Date("2026-12-27T02:00:00.000Z"))).toBe(true);
    expect(await backupLedger(d)).toMatchObject({
      status: "published",
      day: "2026-12-27",
      path: "hourly backup",
    });
    expect(d.publish).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("[job] ledger published 2026-12-27 via hourly backup");
  });

  it("does not publish again on a second run the same hour", async () => {
    let recorded = false;
    const publish = vi.fn(async () => {
      recorded = true;
      return published("2026-12-27");
    });
    const d = deps({
      at: "2026-12-27T03:10:00.000Z",
      hasToday: async () => recorded,
      publish,
    });
    expect(await backupLedger(d)).toMatchObject({ status: "published" });
    expect(await backupLedger(d)).toEqual({ status: "already-published", day: "2026-12-27" });
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it("peek reports missing only after 02:00 when today's row is absent", async () => {
    const d = deps({ at: "2026-12-27T02:00:00.000Z", today: false });
    expect(await peekLedgerBackup(d)).toEqual({ status: "missing", day: "2026-12-27" });
    expect(d.publish).not.toHaveBeenCalled();
  });

  it("times out a publish that runs past the tick window", async () => {
    vi.useFakeTimers();
    const hung = withLedgerTimeout(new Promise(() => {}), LEDGER_PUBLISH_TIMEOUT_MS);
    const assertion = expect(hung).rejects.toThrow(/timed out/);
    await vi.advanceTimersByTimeAsync(LEDGER_PUBLISH_TIMEOUT_MS);
    await assertion;
    vi.useRealTimers();
  });
});

const sentry = vi.hoisted(() => ({ reportError: vi.fn(), flushReports: vi.fn() }));
const ledger = vi.hoisted(() => ({
  peekLedgerNow: vi.fn(),
  publishLedgerBackup: vi.fn(),
  loadLedgerRows: vi.fn(async () => []),
}));

vi.mock("@/lib/sentry", () => sentry);
vi.mock("@/lib/calls-ledger.server", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/calls-ledger.server")>();
  return {
    ...orig,
    peekLedgerNow: ledger.peekLedgerNow,
    publishLedgerBackup: ledger.publishLedgerBackup,
    loadLedgerRows: ledger.loadLedgerRows,
  };
});

const admin = vi.hoisted(() => {
  const chain = (result: { data: unknown; error: null }) => {
    const q: Record<string, unknown> = {};
    const self = () => q;
    for (const method of ["select", "eq", "order", "range", "upsert"]) q[method] = vi.fn(self);
    q["maybeSingle"] = vi.fn(async () => result);
    q["then"] = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject);
    return q;
  };
  return {
    rpc: vi.fn(async () => ({ data: true, error: null })),
    from: vi.fn((table: string) => {
      if (table === "repos") return chain({ data: [], error: null });
      return chain({ data: null, error: null });
    }),
  };
});

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: admin }));

describe("ledger step stays inside the guard tick", () => {
  beforeEach(() => {
    sentry.reportError.mockReset();
    ledger.peekLedgerNow.mockReset();
    ledger.publishLedgerBackup.mockReset();
    admin.rpc.mockClear();
    admin.from.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("logs a publish failure with the ledger step name and still finishes the guard", async () => {
    ledger.peekLedgerNow.mockResolvedValue({ status: "missing", day: "2026-12-27" });
    ledger.publishLedgerBackup.mockRejectedValue(new Error("GitHub refused"));
    const { runJob } = await import("@/lib/early.server");
    const result = await runJob("readings", GUARD_PART);
    expect(result.guarded).toBe(0);
    expect(result.failed).toEqual(["ledger"]);
    expect(sentry.reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "GitHub refused" }),
      expect.objectContaining({ where: "job:ledger" }),
    );
  });

  it("does not report a ledger error when today's row exists, even if the guard overruns", async () => {
    let now = Date.parse("2026-12-27T10:00:00.000Z");
    vi.spyOn(Date, "now").mockImplementation(() => now);
    ledger.peekLedgerNow.mockResolvedValue({ status: "already-published", day: "2026-12-27" });
    admin.from.mockImplementation((table: string) => {
      if (table === "repos") now += 7000;
      const chain = (result: { data: unknown; error: null }) => {
        const q: Record<string, unknown> = {};
        const self = () => q;
        for (const method of ["select", "eq", "order", "range", "upsert"]) q[method] = vi.fn(self);
        q["maybeSingle"] = vi.fn(async () => result);
        q["then"] = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject);
        return q;
      };
      if (table === "repos") return chain({ data: [], error: null });
      return chain({ data: null, error: null });
    });
    const { runJob } = await import("@/lib/early.server");
    const result = await runJob("readings", GUARD_PART);
    expect(result.ledger).toEqual({ status: "already-published", day: "2026-12-27" });
    expect(result.failed).toBeUndefined();
    expect(result.guardBudgetMs).toBe(GUARD_BUDGET_MS);
    expect(ledger.publishLedgerBackup).not.toHaveBeenCalled();
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it("publishes before the guard and shrinks the guard budget when today's row is missing", async () => {
    let now = Date.parse("2026-12-27T10:00:00.000Z");
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const order: string[] = [];
    ledger.peekLedgerNow.mockImplementation(async () => {
      order.push("peek");
      return { status: "missing", day: "2026-12-27" };
    });
    ledger.publishLedgerBackup.mockImplementation(async () => {
      order.push("publish");
      now += 3000;
      return { ...published("2026-12-27"), path: "hourly backup" as const };
    });
    admin.from.mockImplementation((table: string) => {
      if (table === "repos") order.push("guard");
      const chain = (result: { data: unknown; error: null }) => {
        const q: Record<string, unknown> = {};
        const self = () => q;
        for (const method of ["select", "eq", "order", "range", "upsert"]) q[method] = vi.fn(self);
        q["maybeSingle"] = vi.fn(async () => result);
        q["then"] = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject);
        return q;
      };
      if (table === "repos") return chain({ data: [], error: null });
      return chain({ data: null, error: null });
    });
    const { runJob } = await import("@/lib/early.server");
    const result = await runJob("readings", GUARD_PART);
    expect(order.indexOf("publish")).toBeGreaterThan(-1);
    expect(order.indexOf("publish")).toBeLessThan(order.indexOf("guard"));
    expect(result.guardBudgetMs).toBe(5000);
    expect(result.guarded).toBe(0);
    expect(result.failed).toBeUndefined();
  });

  it("reports a publish timeout once and still runs the guard", async () => {
    vi.useFakeTimers();
    ledger.peekLedgerNow.mockResolvedValue({ status: "missing", day: "2026-12-27" });
    ledger.publishLedgerBackup.mockImplementation(() => new Promise(() => {}));
    const { runJob } = await import("@/lib/early.server");
    const pending = runJob("readings", GUARD_PART);
    await vi.advanceTimersByTimeAsync(LEDGER_PUBLISH_TIMEOUT_MS);
    const result = await pending;
    expect(result.failed).toEqual(["ledger"]);
    expect(result.guarded).toBe(0);
    expect(sentry.reportError).toHaveBeenCalledTimes(1);
    expect(sentry.reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Scheduled step "ledger" timed out' }),
      expect.objectContaining({ where: "job:ledger" }),
    );
  });
});

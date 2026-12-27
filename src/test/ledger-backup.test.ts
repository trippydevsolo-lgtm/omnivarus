import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUARD_PART } from "@/lib/job-plan";
import {
  backupLedger,
  ledgerBackupDue,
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
});

const sentry = vi.hoisted(() => ({ reportError: vi.fn(), flushReports: vi.fn() }));
const ledger = vi.hoisted(() => ({
  backupLedgerNow: vi.fn(),
  loadLedgerRows: vi.fn(async () => []),
}));

vi.mock("@/lib/sentry", () => sentry);
vi.mock("@/lib/calls-ledger.server", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/calls-ledger.server")>();
  return {
    ...orig,
    backupLedgerNow: ledger.backupLedgerNow,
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
    ledger.backupLedgerNow.mockReset();
    admin.rpc.mockClear();
    admin.from.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("logs a publish failure with the ledger step name and still finishes the guard", async () => {
    ledger.backupLedgerNow.mockRejectedValue(new Error("GitHub refused"));
    const { runJob } = await import("@/lib/early.server");
    const result = await runJob("readings", GUARD_PART);
    expect(result.guarded).toBe(0);
    expect(result.failed).toEqual(["ledger"]);
    expect(sentry.reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "GitHub refused" }),
      expect.objectContaining({ where: "job:ledger" }),
    );
  });
});

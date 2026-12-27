// Hourly backup for the daily Calls fingerprint. Pure orchestration, tested in
// src/test/ledger-backup.test.ts. The 01:00 UTC Workflow stays the primary path.

/** The Workflow runs 01:00–01:59 UTC; the backup waits until that hour is over. */
export const LEDGER_BACKUP_FROM_HOUR = 2;
/** A missing-day publish may run this long before the tick reports it and continues to the guard. */
export const LEDGER_PUBLISH_TIMEOUT_MS = 4000;

export type LedgerPublishResult = {
  status: "published" | "already-published";
  day: string;
  calls: number;
  root: string;
  url: string;
};

export type LedgerBackupResult =
  | { status: "waiting"; day: string }
  | { status: "already-published"; day: string }
  | { status: "missing"; day: string }
  | (LedgerPublishResult & { path: "hourly backup" });

export type LedgerBackupDeps = {
  now: () => Date;
  /** One read of calls_ledger for this UTC day. Must not touch GitHub or Calls. */
  hasToday: (day: string) => Promise<boolean>;
  publish: () => Promise<LedgerPublishResult>;
  log?: (line: string) => void;
};

export const utcDay = (now: Date) => now.toISOString().slice(0, 10);

export function ledgerBackupDue(now: Date): boolean {
  return now.getUTCHours() >= LEDGER_BACKUP_FROM_HOUR;
}

/**
 * Cheap gate used at the start of the guard tick: before 02:00, or when today's row exists,
 * the caller skips publishing. No GitHub calls and no Calls read.
 */
export async function peekLedgerBackup(
  deps: Pick<LedgerBackupDeps, "now" | "hasToday">,
): Promise<Extract<LedgerBackupResult, { status: "waiting" | "already-published" | "missing" }>> {
  const now = deps.now();
  const day = utcDay(now);
  if (!ledgerBackupDue(now)) return { status: "waiting", day };
  if (await deps.hasToday(day)) return { status: "already-published", day };
  return { status: "missing", day };
}

/** Stops waiting on a publish that would run past the tick window. The write itself is repeat-safe. */
export async function withLedgerTimeout<T>(
  work: Promise<T>,
  ms = LEDGER_PUBLISH_TIMEOUT_MS,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Scheduled step "ledger" timed out')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * If today's fingerprint is missing after the Workflow's hour, publish it once.
 * A recorded day returns at once: no GitHub calls and no Calls read.
 */
export async function backupLedger(deps: LedgerBackupDeps): Promise<LedgerBackupResult> {
  const peek = await peekLedgerBackup(deps);
  if (peek.status !== "missing") return peek;
  const result = await deps.publish();
  (deps.log ?? console.log)(`[job] ledger ${result.status} ${result.day} via hourly backup`);
  return { ...result, path: "hourly backup" };
}

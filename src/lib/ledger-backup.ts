// Hourly backup for the daily Calls fingerprint. Pure orchestration, tested in
// src/test/ledger-backup.test.ts. The 01:00 UTC Workflow stays the primary path.

/** The Workflow runs 01:00–01:59 UTC; the backup waits until that hour is over. */
export const LEDGER_BACKUP_FROM_HOUR = 2;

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
 * If today's fingerprint is missing after the Workflow's hour, publish it once.
 * A recorded day returns at once: no GitHub calls and no Calls read.
 */
export async function backupLedger(deps: LedgerBackupDeps): Promise<LedgerBackupResult> {
  const now = deps.now();
  const day = utcDay(now);
  if (!ledgerBackupDue(now)) return { status: "waiting", day };
  if (await deps.hasToday(day)) return { status: "already-published", day };
  const result = await deps.publish();
  (deps.log ?? console.log)(`[job] ledger ${result.status} ${result.day} via hourly backup`);
  return { ...result, path: "hourly backup" };
}

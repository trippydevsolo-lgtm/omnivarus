// Weekly backup of the long-term tables to Google Drive: pure rules, tested in
// src/test/drive-backup.test.ts. Reading and uploading live in drive-backup.server.ts and the
// Workflow in src/lib/workflows/drive-backup. Docs anchor `backups`.

/** The Drive folder the copies go in. Drive matches the name without regard to case. */
export const BACKUP_FOLDER = "Omnivarus backups";
/** Marks what this backup made, so it never touches anything else in Drive. */
export const BACKUP_MARK = "omnivarusBackup";
/** The newest weekly copies always kept. */
export const KEEP_NEWEST = 8;
/** Rows per file: keeps one step's memory small and each upload well under Drive's 5 MB limit. */
export const PART_ROWS = 50_000;
export const PAGE_ROWS = 1000;
/** `early_history` is deleted after 45 days; rows this young cannot vanish while a run reads them. */
export const EARLY_HISTORY_DAYS = 44;

export type BackupTable = {
  table:
    | "repo_daily"
    | "early_daily"
    | "early_history"
    | "calls"
    | "sector_daily"
    | "evidence_daily"
    | "rising_daily";
  columns: readonly string[];
  /** A unique order, so pages never overlap. */
  order: readonly string[];
  /** Tables with a `day` hold only finished UTC days in a copy: a day still filling changes every hour. */
  byDay: boolean;
  /** Only the last this-many days are on file at all. */
  windowDays?: number;
};

export const BACKUP_TABLES: readonly BackupTable[] = [
  {
    table: "repo_daily",
    columns: ["repo_id", "day", "stars", "forks", "taken_at"],
    order: ["repo_id", "day"],
    byDay: true,
  },
  {
    table: "early_daily",
    columns: [
      "day",
      "repo_id",
      "score",
      "conf",
      "prev",
      "days",
      "parts",
      "stars",
      "sector",
      "flagged",
      "scored_at",
      "recorded_at",
    ],
    order: ["day", "repo_id"],
    byDay: true,
  },
  {
    table: "early_history",
    columns: ["repo_id", "day", "score"],
    order: ["repo_id", "day"],
    byDay: true,
    windowDays: EARLY_HISTORY_DAYS,
  },
  {
    table: "calls",
    columns: [
      "id",
      "repo_id",
      "full_name",
      "called_at",
      "score",
      "confidence",
      "stars_at_call",
      "forks_at_call",
      "reasons",
      "stars_7d",
      "checked_7d_at",
      "stars_30d",
      "checked_30d_at",
      "repo_gone_at",
    ],
    order: ["id"],
    byDay: false,
  },
  {
    table: "sector_daily",
    columns: [
      "day",
      "sector",
      "repos",
      "stars_measured",
      "stars_gained",
      "median_growth",
      "median_momentum",
      "breakout",
      "climbing",
      "steady",
      "cooling",
      "source",
      "recorded_at",
    ],
    order: ["day", "sector"],
    byDay: true,
  },
  {
    table: "evidence_daily",
    columns: ["day", "repo_id", "checked_at", "hn_points", "notable_count", "ext", "recorded_at"],
    order: ["day", "repo_id"],
    byDay: true,
  },
  {
    table: "rising_daily",
    columns: [
      "day",
      "rank",
      "owner",
      "name",
      "sector",
      "stars",
      "gain",
      "days",
      "rate",
      "median",
      "ratio",
      "older",
      "recorded_at",
    ],
    order: ["day", "owner"],
    byDay: true,
  },
];

export function backupTable(name: string): BackupTable {
  const t = BACKUP_TABLES.find((x) => x.table === name);
  if (!t) throw new Error(`Not a backup table: ${name}`);
  return t;
}

const DAY_MS = 86_400_000;
export const utcDay = (d: Date): string => d.toISOString().slice(0, 10);

/** The days a copy made on `day` holds for a table: `before` is the run day itself (left out). */
export function dayWindow(
  t: BackupTable,
  day: string,
): { from: string | null; before: string | null } {
  if (!t.byDay) return { from: null, before: null };
  const from = t.windowDays
    ? utcDay(new Date(Date.parse(`${day}T00:00:00Z`) - t.windowDays * DAY_MS))
    : null;
  return { from, before: day };
}

export type BackupPart = {
  id: string;
  table: BackupTable["table"];
  offset: number;
  limit: number;
  file: string;
};

/** Splits a table's rows into files of at most PART_ROWS. An empty table still gets one (header-only) file. */
export function planParts(
  table: BackupTable["table"],
  rows: number,
  partRows = PART_ROWS,
): BackupPart[] {
  const n = Math.max(1, Math.ceil(rows / partRows));
  return Array.from({ length: n }, (_, i) => {
    const no = String(i + 1).padStart(3, "0");
    return {
      id: `${table}-${no}`,
      table,
      offset: i * partRows,
      limit: partRows,
      file: n === 1 ? `${table}.csv.gz` : `${table}.part-${no}.csv.gz`,
    };
  });
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** RFC 4180 CSV: a header line, then one line per row; nulls are empty, JSON values are written as JSON. */
export function toCsv(
  columns: readonly string[],
  rows: readonly Record<string, unknown>[],
): string {
  const lines = [columns.join(",")];
  for (const r of rows) lines.push(columns.map((c) => cell(r[c])).join(","));
  return `${lines.join("\n")}\n`;
}

export const copyFolderName = (day: string): string => `backup-${day}`;

/**
 * Which finished copies to remove. Keeps the newest KEEP_NEWEST, and the first copy of every month
 * for good. `days` are the UTC days (YYYY-MM-DD) of the copies this backup made; anything that is
 * not a plain day is ignored, so it is never removed.
 */
export function copiesToRemove(days: readonly string[], keepNewest = KEEP_NEWEST): string[] {
  const valid = [...new Set(days.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  const keep = new Set(valid.slice(-keepNewest));
  const months = new Set<string>();
  for (const d of valid) {
    const m = d.slice(0, 7);
    if (!months.has(m)) {
      months.add(m);
      keep.add(d);
    }
  }
  return valid.filter((d) => !keep.has(d));
}

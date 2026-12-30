// Server-only: the weekly Google Drive backup of the long-term tables. Runs only from the
// drive-backup Workflow; no page, server function or public route reaches it.
// Rules live in drive-backup.ts; Docs anchor `backups`.
import {
  BACKUP_FOLDER,
  BACKUP_MARK,
  BACKUP_TABLES,
  PAGE_ROWS,
  backupTable,
  copiesToRemove,
  copyFolderName,
  dayWindow,
  planParts,
  toCsv,
  utcDay,
  type BackupPart,
  type BackupTable,
} from "./drive-backup";

const API = "https://connector-gateway.lovable.dev/google_drive/drive/v3";
const UPLOAD = "https://connector-gateway.lovable.dev/google_drive/upload/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";
/** Drive refuses a one-request upload over 5 MB. */
const MAX_UPLOAD_BYTES = 4_500_000;

function headers(): Record<string, string> {
  const key = process.env["LOVABLE_API_KEY"];
  const conn = process.env["GOOGLE_DRIVE_API_KEY"];
  if (!key || !conn) throw new Error("Google Drive is not connected to this project.");
  return { Authorization: `Bearer ${key}`, "X-Connection-Api-Key": conn };
}

async function drive<T>(url: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...headers(), ...(init.headers as Record<string, string> | undefined) },
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 500);
    console.error(`[backup] Drive ${init.method ?? "GET"} failed [${res.status}]: ${body}`);
    throw new Error(`Google Drive request failed [${res.status}]: ${body}`);
  }
  if (res.status === 204) return null as T;
  return (await res.json()) as T;
}

type DriveFile = {
  id: string;
  name: string;
  size?: string;
  mimeType?: string;
  appProperties?: Record<string, string>;
};

async function list(q: string, signal?: AbortSignal): Promise<DriveFile[]> {
  const out: DriveFile[] = [];
  let pageToken = "";
  for (;;) {
    const p = new URLSearchParams({
      q,
      fields: "nextPageToken,files(id,name,size,mimeType,appProperties)",
      pageSize: "1000",
    });
    if (pageToken) p.set("pageToken", pageToken);
    const page = await drive<{ files?: DriveFile[]; nextPageToken?: string }>(
      `${API}/files?${p.toString()}`,
      { method: "GET" },
      signal,
    );
    out.push(...(page.files ?? []));
    if (!page.nextPageToken) return out;
    pageToken = page.nextPageToken;
  }
}

const quote = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const marked = (value: string) => `appProperties has { key='${BACKUP_MARK}' and value='${value}' }`;

function createFolder(
  name: string,
  parent: string | null,
  props: Record<string, string>,
  signal?: AbortSignal,
): Promise<DriveFile> {
  return drive<DriveFile>(
    `${API}/files?fields=id,name`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        mimeType: FOLDER_MIME,
        appProperties: props,
        ...(parent ? { parents: [parent] } : {}),
      }),
    },
    signal,
  );
}

async function upload(
  folderId: string,
  name: string,
  mime: string,
  bytes: Uint8Array,
  props: Record<string, string>,
  signal?: AbortSignal,
): Promise<DriveFile> {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error(`${name} is ${bytes.byteLength} bytes, over the one-request upload limit.`);
  }
  // A retry must not leave two files of the same name in the copy.
  const old = await list(
    `'${folderId}' in parents and name='${quote(name)}' and trashed=false and ${marked("file")}`,
    signal,
  );
  for (const f of old) await drive(`${API}/files/${f.id}`, { method: "DELETE" }, signal);

  const boundary = `omv${bytes.byteLength}x${name.length}boundary7d1f`;
  const enc = new TextEncoder();
  const head = enc.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({
      name,
      parents: [folderId],
      mimeType: mime,
      appProperties: { [BACKUP_MARK]: "file", ...props },
    })}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`,
  );
  const tail = enc.encode(`\r\n--${boundary}--`);
  const body = new Uint8Array(head.byteLength + bytes.byteLength + tail.byteLength);
  body.set(head, 0);
  body.set(bytes, head.byteLength);
  body.set(tail, head.byteLength + bytes.byteLength);
  return drive<DriveFile>(
    `${UPLOAD}/files?uploadType=multipart&fields=id,name,size`,
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    },
    signal,
  );
}

/** Gzip with the web-standard stream, which the server runtime and the workflow build both have. */
async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function countRows(t: BackupTable, day: string): Promise<number> {
  const db = await admin();
  const w = dayWindow(t, day);
  let q = db.from(t.table).select("*", { count: "exact", head: true });
  if (w.before) q = q.lt("day", w.before);
  if (w.from) q = q.gte("day", w.from);
  const { count, error } = await q;
  if (error || count === null)
    throw new Error(`${t.table} could not be counted: ${error?.message}`);
  return count;
}

async function readPage(
  t: BackupTable,
  day: string,
  from: number,
  to: number,
): Promise<Record<string, unknown>[]> {
  const db = await admin();
  const w = dayWindow(t, day);
  let q = db.from(t.table).select(t.columns.join(","));
  if (w.before) q = q.lt("day", w.before);
  if (w.from) q = q.gte("day", w.from);
  for (const col of t.order) q = q.order(col, { ascending: true });
  const { data, error } = await q.range(from, to);
  if (error) throw new Error(`${t.table} could not be read: ${error.message}`);
  return (data ?? []) as unknown as Record<string, unknown>[];
}

export type BackupPlan = {
  day: string;
  counts: Record<string, number>;
  parts: BackupPart[];
};

/** Step 1: fixes the run's day and how many rows each table holds, and splits them into files. */
export async function planBackup(now = new Date()): Promise<BackupPlan> {
  const day = utcDay(now);
  const counts: Record<string, number> = {};
  const parts: BackupPart[] = [];
  for (const t of BACKUP_TABLES) {
    const n = await countRows(t, day);
    counts[t.table] = n;
    parts.push(...planParts(t.table, n));
  }
  return { day, counts, parts };
}

export type BackupFolders = { rootId: string; copyId: string; copyName: string };

/** Step 2: finds (or makes) the backup folder and this run's dated folder inside it. */
export async function prepareFolders(day: string, signal?: AbortSignal): Promise<BackupFolders> {
  const folder = `mimeType='${FOLDER_MIME}' and trashed=false`;
  let root =
    (await list(`${folder} and ${marked("root")}`, signal))[0] ??
    (await list(`${folder} and name='${quote(BACKUP_FOLDER)}' and 'me' in owners`, signal))[0];
  if (!root) root = await createFolder(BACKUP_FOLDER, null, { [BACKUP_MARK]: "root" }, signal);

  const copyName = copyFolderName(day);
  const existing = (
    await list(`'${root.id}' in parents and ${folder} and ${marked("copy")}`, signal)
  ).find((f) => f.appProperties?.["day"] === day);
  const copy =
    existing ??
    (await createFolder(copyName, root.id, { [BACKUP_MARK]: "copy", day, complete: "0" }, signal));
  return { rootId: root.id, copyId: copy.id, copyName };
}

export type PartResult = { file: string; rows: number; bytes: number };

/** Step 3, once per file: reads one slice of a table, compresses it and uploads it. */
export async function exportPart(
  part: BackupPart,
  day: string,
  copyId: string,
  signal?: AbortSignal,
): Promise<PartResult> {
  const t = backupTable(part.table);
  const rows: Record<string, unknown>[] = [];
  // Five pages at a time: one request may hold at most six fetches open.
  for (let from = part.offset; from < part.offset + part.limit; from += PAGE_ROWS * 5) {
    const starts: number[] = [];
    for (
      let s = from;
      s < Math.min(from + PAGE_ROWS * 5, part.offset + part.limit);
      s += PAGE_ROWS
    ) {
      starts.push(s);
    }
    const pages = await Promise.all(starts.map((s) => readPage(t, day, s, s + PAGE_ROWS - 1)));
    for (const p of pages) rows.push(...p);
    if (pages.some((p) => p.length < PAGE_ROWS)) break;
  }
  const bytes = await gzip(toCsv(t.columns, rows));
  await upload(
    copyId,
    part.file,
    "application/gzip",
    bytes,
    { table: t.table, rows: String(rows.length), part: part.id },
    signal,
  );
  console.log(`[backup] ${part.file}: ${rows.length} rows, ${bytes.byteLength} bytes`);
  return { file: part.file, rows: rows.length, bytes: bytes.byteLength };
}

export type TableSummary = {
  table: string;
  files: number;
  bytes: number;
  rows: number;
  databaseRows: number;
};
export type BackupSummary = {
  day: string;
  folder: string;
  folderUrl: string;
  tables: TableSummary[];
};

/**
 * Step 4: adds up what is in the run's folder, counts the database again and compares. Throws on any
 * difference, so a copy that does not match is never marked finished and never counts for clean-up.
 */
export async function verifyBackup(
  plan: BackupPlan,
  folders: BackupFolders,
  signal?: AbortSignal,
): Promise<BackupSummary> {
  const files = await list(
    `'${folders.copyId}' in parents and trashed=false and ${marked("file")}`,
    signal,
  );
  const tables: TableSummary[] = [];
  for (const t of BACKUP_TABLES) {
    const mine = files.filter((f) => f.appProperties?.["table"] === t.table);
    const expected = plan.parts
      .filter((p) => p.table === t.table)
      .map((p) => p.file)
      .sort();
    const got = mine.map((f) => f.name).sort();
    if (expected.join("|") !== got.join("|")) {
      throw new Error(`${t.table}: expected files ${expected.join(", ")}, found ${got.join(", ")}`);
    }
    const rows = mine.reduce((n, f) => n + Number(f.appProperties?.["rows"] ?? Number.NaN), 0);
    const databaseRows = await countRows(t, plan.day);
    if (rows !== databaseRows || rows !== plan.counts[t.table]) {
      throw new Error(`${t.table}: ${rows} rows in the copy, ${databaseRows} in the database`);
    }
    tables.push({
      table: t.table,
      files: mine.length,
      bytes: mine.reduce((n, f) => n + Number(f.size ?? 0), 0),
      rows,
      databaseRows,
    });
  }
  const summary: BackupSummary = {
    day: plan.day,
    folder: `${BACKUP_FOLDER}/${folders.copyName}`,
    folderUrl: `https://drive.google.com/drive/folders/${folders.copyId}`,
    tables,
  };
  await upload(
    folders.copyId,
    "manifest.json",
    "application/json",
    new TextEncoder().encode(
      `${JSON.stringify({ ...summary, madeAt: new Date().toISOString() }, null, 2)}\n`,
    ),
    { table: "manifest" },
    signal,
  );
  await drive(
    `${API}/files/${folders.copyId}?fields=id`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appProperties: { complete: "1" } }),
    },
    signal,
  );
  return summary;
}

/**
 * Step 5: moves older copies to Drive's bin (Google empties it after 30 days). Only folders this
 * backup made, inside the backup folder, and only finished ones count as copies.
 */
export async function pruneCopies(
  rootId: string,
  signal?: AbortSignal,
): Promise<{ kept: string[]; removed: string[] }> {
  const copies = (
    await list(
      `'${rootId}' in parents and mimeType='${FOLDER_MIME}' and trashed=false and ${marked("copy")}`,
      signal,
    )
  ).filter((f) => f.appProperties?.["complete"] === "1" && f.appProperties["day"]);
  const days = copies.map((f) => f.appProperties?.["day"] ?? "");
  const remove = new Set(copiesToRemove(days));
  for (const f of copies) {
    if (!remove.has(f.appProperties?.["day"] ?? "")) continue;
    await drive(
      `${API}/files/${f.id}?fields=id`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trashed: true }),
      },
      signal,
    );
  }
  return { kept: days.filter((d) => !remove.has(d)).sort(), removed: [...remove].sort() };
}

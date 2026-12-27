// Server-only: reads every Call and publishes the daily fingerprint to GitHub.
// Rules and the file format live in calls-ledger.ts; Docs anchor `calls-proof`.
import {
  LEDGER_BRANCH,
  LEDGER_REPO,
  buildLedger,
  ledgerPath,
  parseLedger,
  type CallRecord,
  type Ledger,
} from "./calls-ledger";
import {
  backupLedger,
  peekLedgerBackup,
  type LedgerBackupResult,
  type LedgerPublishResult,
} from "./ledger-backup";
import { ghSend, publicDb } from "./radar.server";

const RECORD_COLS =
  "id, repo_id, full_name, called_at, score, confidence, stars_at_call, forks_at_call, reasons, stars_7d, checked_7d_at, stars_30d, checked_30d_at" as const;
const PAGE = 1000;

/** Every Call, oldest first, read with the public key: the fingerprint covers exactly what anyone can read. */
export async function loadCallRecords(): Promise<CallRecord[]> {
  const db = publicDb();
  const out: CallRecord[] = [];
  let after = 0;
  for (;;) {
    const { data, error } = await db
      .from("calls")
      .select(RECORD_COLS)
      .gt("id", after)
      .order("id", { ascending: true })
      .limit(PAGE);
    if (error) throw new Error(`Calls could not be read: ${error.message}`);
    const rows = data ?? [];
    out.push(...rows);
    const last = rows[rows.length - 1];
    if (!last) break;
    after = last.id;
  }
  return out;
}

export type LedgerRow = {
  day: string;
  root: string;
  call_count: number;
  prev_root: string | null;
  commit_sha: string | null;
  file_url: string;
};

type Sent = { status: number; data: unknown };
export type LedgerDeps = {
  now: () => Date;
  records: () => Promise<CallRecord[]>;
  /** The newest published row, if any. */
  latest: () => Promise<LedgerRow | null>;
  save: (row: LedgerRow) => Promise<void>;
  send: (method: "GET" | "POST" | "PUT", path: string, body?: unknown) => Promise<Sent>;
};

const base64 = (text: string) => {
  let bin = "";
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte);
  return btoa(bin);
};
const fromBase64 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (ch) => ch.charCodeAt(0)));
const field = (data: unknown, ...path: string[]): unknown =>
  path.reduce<unknown>(
    (at, key) => (at && typeof at === "object" ? (at as Record<string, unknown>)[key] : undefined),
    data,
  );
const fail = (what: string, r: Sent) =>
  new Error(`${what} failed [${r.status}]: ${JSON.stringify(r.data).slice(0, 300)}`);

const BRANCH_README = `# Omnivarus Calls fingerprints

This branch holds one file per day in \`ledger/\`. Each file lists a SHA-256 fingerprint of every Call
on https://omnivarus.dev/calls as it was that day, plus one fingerprint for the whole list.
GitHub's commit history shows when each file was added. Files are only ever added, never edited.

How to check them: https://omnivarus.dev/docs#calls-proof
`;

/** The fingerprint branch has its own history and none of the app's code. Created on first use. */
async function ensureBranch(send: LedgerDeps["send"]) {
  const repo = `/repos/${LEDGER_REPO}`;
  const ref = await send("GET", `${repo}/git/ref/heads/${LEDGER_BRANCH}`);
  if (ref.status === 200) return;
  if (ref.status !== 404) throw fail("Reading the fingerprint branch", ref);
  const tree = await send("POST", `${repo}/git/trees`, {
    tree: [{ path: "README.md", mode: "100644", type: "blob", content: BRANCH_README }],
  });
  const treeSha = field(tree.data, "sha");
  if (tree.status !== 201 || typeof treeSha !== "string") throw fail("Creating the branch", tree);
  const commit = await send("POST", `${repo}/git/commits`, {
    message: "Start the Omnivarus Calls fingerprint record",
    tree: treeSha,
    parents: [],
  });
  const commitSha = field(commit.data, "sha");
  if (commit.status !== 201 || typeof commitSha !== "string")
    throw fail("Creating the branch", commit);
  const made = await send("POST", `${repo}/git/refs`, {
    ref: `refs/heads/${LEDGER_BRANCH}`,
    sha: commitSha,
  });
  // 422 here means another run created the branch a moment ago.
  if (made.status !== 201 && made.status !== 422) throw fail("Creating the branch", made);
}

export type PublishResult = {
  status: "published" | "already-published";
  day: string;
  calls: number;
  root: string;
  url: string;
};

/**
 * Publishes today's fingerprint (UTC day). Safe to repeat: a day that is already recorded is left alone,
 * and a file that already exists on GitHub is never overwritten, only recorded.
 */
export async function publishLedger(deps: LedgerDeps): Promise<PublishResult> {
  const now = deps.now();
  const day = now.toISOString().slice(0, 10);
  const latest = await deps.latest();
  if (latest && latest.day >= day)
    return {
      status: "already-published",
      day: latest.day,
      calls: latest.call_count,
      root: latest.root,
      url: latest.file_url,
    };

  const built = await buildLedger(await deps.records(), {
    day,
    generatedAt: now.toISOString(),
    prev: latest ? { day: latest.day, root: latest.root } : null,
  });
  await ensureBranch(deps.send);

  const path = `/repos/${LEDGER_REPO}/contents/${ledgerPath(day)}`;
  const put = await deps.send("PUT", path, {
    message: `Calls fingerprint ${day}: ${built.count} calls, ${built.root.slice(0, 12)}`,
    content: base64(`${JSON.stringify(built, null, 1)}\n`),
    branch: LEDGER_BRANCH,
  });

  let ledger: Ledger = built;
  let url = field(put.data, "content", "html_url");
  let commit = field(put.data, "commit", "sha");
  if (put.status === 422) {
    // The file is already there (an earlier run published it but its record was lost). Keep it as it is.
    const got = await deps.send("GET", `${path}?ref=${LEDGER_BRANCH}`);
    const content = field(got.data, "content");
    const existing =
      got.status === 200 && typeof content === "string"
        ? parseLedger(JSON.parse(fromBase64(content)))
        : null;
    if (!existing) throw fail("Reading the existing fingerprint file", got);
    ledger = existing;
    url = field(got.data, "html_url");
    commit = null;
  } else if (put.status !== 201) throw fail("Publishing the fingerprint", put);
  if (typeof url !== "string") throw new Error("GitHub did not return the file's address");

  await deps.save({
    day,
    root: ledger.root,
    call_count: ledger.count,
    prev_root: ledger.prev?.root ?? null,
    commit_sha: typeof commit === "string" ? commit : null,
    file_url: url,
  });
  return { status: "published", day, calls: ledger.count, root: ledger.root, url };
}

/** The real thing: live Calls, the GitHub connection and the `calls_ledger` table. */
export async function publishLedgerNow(): Promise<PublishResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return publishLedger({
    now: () => new Date(),
    records: loadCallRecords,
    latest: async () => {
      const { data, error } = await supabaseAdmin
        .from("calls_ledger")
        .select("day, root, call_count, prev_root, commit_sha, file_url")
        .order("day", { ascending: false })
        .limit(1);
      if (error) throw new Error(`Fingerprint record could not be read: ${error.message}`);
      return data?.[0] ?? null;
    },
    save: async (row) => {
      const { error } = await supabaseAdmin.from("calls_ledger").insert(row);
      if (error) throw new Error(`Fingerprint record could not be saved: ${error.message}`);
    },
    send: ghSend,
  });
}

/** One read: whether `calls_ledger` already has a row for this UTC day. No GitHub, no Calls. */
export async function hasTodayLedger(day: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("calls_ledger")
    .select("day")
    .eq("day", day)
    .maybeSingle();
  if (error) throw new Error(`Fingerprint record could not be read: ${error.message}`);
  return data?.day === day;
}

/** Cheap start-of-tick check: 02:00 gate, then one calls_ledger read for today. */
export async function peekLedgerNow(): Promise<LedgerBackupResult> {
  return peekLedgerBackup({ now: () => new Date(), hasToday: hasTodayLedger });
}

/** Publish today's fingerprint and log that the hourly backup did it. */
export async function publishLedgerBackup(): Promise<
  LedgerPublishResult & { path: "hourly backup" }
> {
  const result = await publishLedgerNow();
  console.log(`[job] ledger ${result.status} ${result.day} via hourly backup`);
  return { ...result, path: "hourly backup" };
}

/** Hourly backup: cheap day check, then the same repeat-safe publish as the Workflow. */
export async function backupLedgerNow(): Promise<LedgerBackupResult> {
  return backupLedger({
    now: () => new Date(),
    hasToday: hasTodayLedger,
    publish: publishLedgerNow,
  });
}

/** The latest published fingerprints, newest first, for the Called it page. */
export async function loadLedgerRows(limit = 7) {
  const { data } = await publicDb()
    .from("calls_ledger")
    .select("day, root, call_count, commit_sha, file_url, published_at")
    .order("day", { ascending: false })
    .limit(limit);
  return data ?? [];
}

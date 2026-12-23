// Tamper-proof Calls: the daily fingerprint. Pure and tested (src/test/calls-ledger.test.ts).
// Once a day Omnivarus publishes a SHA-256 fingerprint of every Call to a public GitHub branch.
// The format is versioned: changing a line below is a METHOD change (Docs #calls-proof, changelog)
// and needs a new version label, because old published fingerprints must stay checkable.
import type { Json } from "@/integrations/supabase/types";

export const LEDGER_FORMAT = "omnivarus-calls-ledger";
export const LEDGER_VERSION = 1;
export const LEDGER_REPO = "trippydevsolo-lgtm/omnivarus";
export const LEDGER_BRANCH = "calls-ledger";
export const LEDGER_BRANCH_URL = `https://github.com/${LEDGER_REPO}/tree/${LEDGER_BRANCH}/ledger`;
export const LEDGER_HISTORY_URL = `https://github.com/${LEDGER_REPO}/commits/${LEDGER_BRANCH}`;
/** Where anyone can download the Calls exactly as they are stored now. */
export const CALLS_EXPORT_PATH = "/api/public/calls.json";

export const ledgerPath = (day: string) => `ledger/${day}.json`;
export const ledgerRawUrl = (day: string) =>
  `https://raw.githubusercontent.com/${LEDGER_REPO}/${LEDGER_BRANCH}/${ledgerPath(day)}`;

/** One Call as stored. */
export type CallRecord = {
  id: number;
  repo_id: number;
  full_name: string;
  called_at: string;
  score: number;
  confidence: number;
  stars_at_call: number;
  forks_at_call: number;
  reasons: Json | null;
  stars_7d: number | null;
  checked_7d_at: string | null;
  stars_30d: number | null;
  checked_30d_at: string | null;
};

export type LedgerEntry = {
  id: number;
  repo: string;
  called_at: string;
  /** Fingerprint of everything fixed when the call was made. */
  call: string;
  /** Fingerprint of the 7-day result, null until it is recorded. */
  d7: string | null;
  /** Fingerprint of the 30-day result, null until it is recorded. */
  d30: string | null;
};

export type Ledger = {
  format: typeof LEDGER_FORMAT;
  v: number;
  day: string;
  generated_at: string;
  count: number;
  root: string;
  /** The day before's fingerprint, so the daily files form a chain. */
  prev: { day: string; root: string } | null;
  entries: LedgerEntry[];
};

/** JSON with object keys sorted at every level, so the same data always gives the same text. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`)
    .join(",")}}`;
}

/** Times are compared as Unix milliseconds, so the same instant written two ways still matches. */
const ms = (iso: string | null) => (iso ? String(Date.parse(iso)) : "");

/** The text that is fingerprinted for a call: every field fixed at call time. */
export function callLine(c: CallRecord): string {
  return [
    `v${LEDGER_VERSION}`,
    c.id,
    c.repo_id,
    c.full_name,
    ms(c.called_at),
    c.score,
    c.confidence,
    c.stars_at_call,
    c.forks_at_call,
    stableJson(c.reasons),
  ].join("|");
}

/** The text that is fingerprinted for a result, or null while that result is not recorded. */
export function outcomeLine(c: CallRecord, days: 7 | 30): string | null {
  const stars = days === 7 ? c.stars_7d : c.stars_30d;
  const checked = days === 7 ? c.checked_7d_at : c.checked_30d_at;
  if (stars === null && !checked) return null;
  // A Call graded with no reading (repo gone at the mark) is fingerprinted as "gone", a miss.
  return [`v${LEDGER_VERSION}`, c.id, `${days}d`, stars ?? "gone", ms(checked)].join("|");
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function entryOf(c: CallRecord): Promise<LedgerEntry> {
  const d7 = outcomeLine(c, 7);
  const d30 = outcomeLine(c, 30);
  return {
    id: c.id,
    repo: c.full_name,
    called_at: new Date(c.called_at).toISOString(),
    call: await sha256Hex(callLine(c)),
    d7: d7 === null ? null : await sha256Hex(d7),
    d30: d30 === null ? null : await sha256Hex(d30),
  };
}

/** The one fingerprint for a whole day: every entry's fingerprints, in id order. */
export function rootOf(entries: LedgerEntry[]): Promise<string> {
  return sha256Hex(
    entries.map((e) => `${e.id}:${e.call}:${e.d7 ?? "-"}:${e.d30 ?? "-"}`).join("\n"),
  );
}

export async function buildLedger(
  records: CallRecord[],
  at: { day: string; generatedAt: string; prev: Ledger["prev"] },
): Promise<Ledger> {
  const entries = await Promise.all([...records].sort((a, b) => a.id - b.id).map(entryOf));
  return {
    format: LEDGER_FORMAT,
    v: LEDGER_VERSION,
    day: at.day,
    generated_at: at.generatedAt,
    count: entries.length,
    root: await rootOf(entries),
    prev: at.prev,
    entries,
  };
}

/** A published file, checked for shape before anything is compared with it. */
export function parseLedger(value: unknown): Ledger | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (v["format"] !== LEDGER_FORMAT || v["v"] !== LEDGER_VERSION) return null;
  if (typeof v["root"] !== "string" || typeof v["day"] !== "string") return null;
  if (!Array.isArray(v["entries"])) return null;
  const hash = (x: unknown) => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
  const ok = v["entries"].every((e: unknown) => {
    if (!e || typeof e !== "object") return false;
    const r = e as Record<string, unknown>;
    return (
      Number.isInteger(r["id"]) &&
      hash(r["call"]) &&
      (r["d7"] === null || hash(r["d7"])) &&
      (r["d30"] === null || hash(r["d30"]))
    );
  });
  return ok ? (value as Ledger) : null;
}

export type LedgerCheck = {
  /** True only when the file is consistent and every published call is still here, unchanged. */
  ok: boolean;
  /** The file's own fingerprint matches its entries. */
  fileConsistent: boolean;
  checked: number;
  /** Published calls that are no longer in the live list. */
  missing: number[];
  /** Published calls whose call data or a recorded result differs now. */
  changed: number[];
  /** Calls made after this file was published; the next file covers them. */
  newer: number;
};

/**
 * Compares a published daily file with the Calls as they are now.
 * A result that was empty when published may be filled in later; once published it may not change.
 */
export async function verifyLedger(ledger: Ledger, records: CallRecord[]): Promise<LedgerCheck> {
  const live = new Map<number, LedgerEntry>();
  for (const entry of await Promise.all(records.map(entryOf))) live.set(entry.id, entry);
  const missing: number[] = [];
  const changed: number[] = [];
  const seen = new Set<number>();
  for (const e of ledger.entries) {
    seen.add(e.id);
    const now = live.get(e.id);
    if (!now) missing.push(e.id);
    else if (
      now.call !== e.call ||
      (e.d7 !== null && now.d7 !== e.d7) ||
      (e.d30 !== null && now.d30 !== e.d30)
    )
      changed.push(e.id);
  }
  const fileConsistent =
    (await rootOf(ledger.entries)) === ledger.root && ledger.count === ledger.entries.length;
  return {
    ok: fileConsistent && missing.length === 0 && changed.length === 0,
    fileConsistent,
    checked: ledger.entries.length,
    missing,
    changed,
    newer: records.filter((r) => !seen.has(r.id)).length,
  };
}

/** The short form shown on pages; the full value is always linked or copyable beside it. */
export const shortHash = (hash: string) => `${hash.slice(0, 12)}…${hash.slice(-6)}`;

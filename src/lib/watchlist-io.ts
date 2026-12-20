// Watchlist export and import. Runs only in the browser: the file is built and read on the device
// and never sent to Omnivarus. Importing only adds; nothing already saved is removed.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";
export const EXPORT_FORMAT = "firstblip-watchlist";
export const EXPORT_VERSION = 1;
export const MAX_IMPORT_BYTES = 200_000;
export const MAX_IMPORT_ITEMS = 500;

const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

export type WatchlistExport = {
  format: typeof EXPORT_FORMAT;
  version: number;
  exported_at: string;
  watchlist: string[];
  follows: string[];
};

export type ParsedImport = {
  watchlist: string[];
  follows: string[];
  invalid: number;
  error?: string;
};

export function buildExport(
  watchlist: string[],
  follows: string[],
  now = new Date(),
): WatchlistExport {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exported_at: now.toISOString(),
    watchlist: [...watchlist].sort((a, b) => a.localeCompare(b)),
    follows: [...follows].sort((a, b) => a.localeCompare(b)),
  };
}

export function exportFileName(now = new Date()): string {
  return `omnivarus-watchlist-${now.toISOString().slice(0, 10)}.json`;
}

/** owner/repo, a github.com URL, or a Omnivarus /repo/owner/name link. Returns null when it isn't one. */
export function normaliseRepo(input: string): string | null {
  let s = input.trim().replace(/^["']|["']$/g, "");
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/^https?:\/\/[^/]+\/repo\//i, "");
  s = s
    .replace(/\.git$/i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const parts = s.split("/");
  if (parts.length < 2) return null;
  const name = `${parts[0]}/${parts[1]}`;
  return REPO.test(name) && !/^\.+$/.test(parts[1] ?? "") ? name : null;
}

export function normaliseLogin(input: string): string | null {
  const s = input
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\/+$/, "");
  return LOGIN.test(s) && !s.endsWith("-") ? s : null;
}

function dedupe(list: string[]): string[] {
  const seen = new Set<string>();
  return list.filter((x) => {
    const k = x.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function collect(raw: unknown[], norm: (s: string) => string | null) {
  let invalid = 0;
  const out: string[] = [];
  for (const item of raw) {
    const n = typeof item === "string" ? norm(item) : null;
    if (n) out.push(n);
    else invalid++;
  }
  return { list: dedupe(out), invalid };
}

/** Reads a Omnivarus export, a JSON list of repo names, or plain text / CSV with one repo per line. */
export function parseImport(text: string): ParsedImport {
  const empty = { watchlist: [], follows: [], invalid: 0 };
  if (text.length > MAX_IMPORT_BYTES)
    return { ...empty, error: msg("That file is too big. Exports are well under 200 KB.") };
  const trimmed = text.trim();
  if (!trimmed) return { ...empty, error: msg("That file is empty.") };

  let repos: unknown[] = [];
  let logins: unknown[] = [];
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      return { ...empty, error: msg("That file isn't valid JSON.") };
    }
    if (Array.isArray(data)) repos = data;
    else if (data && typeof data === "object") {
      const o = data as Record<string, unknown>;
      if (Array.isArray(o["watchlist"])) repos = o["watchlist"];
      if (Array.isArray(o["follows"])) logins = o["follows"];
      if (!Array.isArray(o["watchlist"]) && !Array.isArray(o["follows"]))
        return { ...empty, error: msg("No watchlist or followed builders found in that file.") };
    }
  } else {
    repos = trimmed
      .split(/[\r\n,;\t]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !/^(full_?name|repo(sitory)?|name)$/i.test(s));
  }

  if (repos.length + logins.length > MAX_IMPORT_ITEMS)
    return {
      ...empty,
      error: interpolate(msg("That file has more than {maxImportItems} entries."), {
        maxImportItems: MAX_IMPORT_ITEMS,
      }),
    };
  const r = collect(repos, normaliseRepo);
  const l = collect(logins, normaliseLogin);
  const result = { watchlist: r.list, follows: l.list, invalid: r.invalid + l.invalid };
  if (result.watchlist.length === 0 && result.follows.length === 0)
    return {
      ...result,
      error: msg("No repository names found. Use owner/name, one per line, or a Omnivarus export."),
    };
  return result;
}

/** Adds incoming names that aren't saved yet (case-insensitive). The caller applies any cap. */
export function newOnly(current: string[], incoming: string[]): string[] {
  const have = new Set(current.map((x) => x.toLowerCase()));
  return incoming.filter((x) => !have.has(x.toLowerCase()));
}

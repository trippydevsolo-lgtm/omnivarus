import { useSyncExternalStore } from "react";

// Recently viewed dossiers. Kept in this browser only, never sent to Omnivarus.
export const RECENT_KEY = "firstblip:recent";
export const RECENT_MAX = 10;
const EVENT = "firstblip:recent";
const EMPTY: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

// owner/name as GitHub allows it; "." and ".." alone are never valid.
const NAME_RE = /^(?!\.+\/)[A-Za-z0-9_.-]+\/(?!\.+$)[A-Za-z0-9_.-]+$/;

/** Newest first, no duplicates (case-insensitive), at most RECENT_MAX. */
export function pushRecent(list: readonly string[], fullName: string): string[] {
  if (!NAME_RE.test(fullName)) return [...list];
  const key = fullName.toLowerCase();
  return [fullName, ...list.filter((n) => n.toLowerCase() !== key)].slice(0, RECENT_MAX);
}

export function parseRecent(raw: string | null): string[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed
      .filter((x): x is string => typeof x === "string" && NAME_RE.test(x))
      .slice(0, RECENT_MAX);
  } catch {
    return EMPTY;
  }
}

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(RECENT_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.list;
  cache = { raw, list: parseRecent(raw) };
  return cache.list;
}

export function recordRecent(fullName: string) {
  try {
    const next = pushRecent(read(), fullName);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage blocked: nothing to remember.
  }
}

export function clearRecent() {
  try {
    window.localStorage.removeItem(RECENT_KEY);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // ignore
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useRecent(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

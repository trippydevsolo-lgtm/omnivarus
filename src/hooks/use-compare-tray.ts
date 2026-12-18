import { useSyncExternalStore } from "react";

// The compare tray: up to four repos picked from anywhere, kept in this browser only.
export const TRAY_KEY = "firstblip:compare-tray";
export const TRAY_MAX = 4;
const EVENT = "firstblip:compare-tray";
const EMPTY: string[] = [];
// owner/name as GitHub allows it; "." and ".." alone are never valid.
const NAME_RE = /^(?!\.+\/)[A-Za-z0-9_.-]+\/(?!\.+$)[A-Za-z0-9_.-]+$/;
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

export function parseTray(raw: string | null): string[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    const out: string[] = [];
    for (const x of parsed) {
      if (typeof x !== "string" || !NAME_RE.test(x)) continue;
      if (out.some((n) => n.toLowerCase() === x.toLowerCase())) continue;
      out.push(x);
    }
    return out.slice(0, TRAY_MAX);
  } catch {
    return EMPTY;
  }
}

export type TrayResult = { list: string[]; result: "added" | "removed" | "full" | "invalid" };

/** Adds the repo, or removes it if it is already in the tray. A full tray adds nothing. */
export function toggleInTray(list: readonly string[], fullName: string): TrayResult {
  if (!NAME_RE.test(fullName)) return { list: [...list], result: "invalid" };
  const key = fullName.toLowerCase();
  if (list.some((n) => n.toLowerCase() === key))
    return { list: list.filter((n) => n.toLowerCase() !== key), result: "removed" };
  if (list.length >= TRAY_MAX) return { list: [...list], result: "full" };
  return { list: [...list, fullName], result: "added" };
}

export function compareSearch(list: readonly string[]) {
  return { a: list[0] ?? "", b: list[1] ?? "", c: list[2] ?? "", d: list[3] ?? "" };
}

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(TRAY_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.list;
  cache = { raw, list: parseTray(raw) };
  return cache.list;
}

function write(list: string[]) {
  try {
    window.localStorage.setItem(TRAY_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(EVENT));
}

export function toggleTray(fullName: string): TrayResult["result"] {
  const r = toggleInTray(read(), fullName);
  if (r.result === "added" || r.result === "removed") write(r.list);
  return r.result;
}

export const clearTray = () => write([]);

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useCompareTray(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

import type { SignalLabel } from "./signal-labels";
// Saved Screener views: filter sets kept in this browser only (key below, listed on the Cookies
// page). A view is just the Screener's own link, so it can be shared as a link too.
import { useCallback, useSyncExternalStore } from "react";

export const SAVED_VIEWS_KEY = "firstblip:screener-views";
const EVENT = "firstblip:screener-views";
export const MAX_SAVED_VIEWS = 12;

export type ScreenerFilters = {
  q: string;
  sector: string;
  lang: string;
  sort: string;
  asc: boolean;
  flagged: boolean;
  adult: boolean;
  /** Signal label filter (breakout, climbing, steady, cooling); missing in views saved before it. */
  label?: "" | SignalLabel;
};

export type SavedView = ScreenerFilters & { id: string; name: string; at: string };

const EMPTY: SavedView[] = [];
let cacheRaw: string | null = null;
let cacheVal: SavedView[] = EMPTY;

function isView(v: unknown): v is SavedView {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o["id"] === "string" &&
    typeof o["name"] === "string" &&
    ["q", "sector", "lang", "sort"].every((k) => typeof o[k] === "string") &&
    ["asc", "flagged", "adult"].every((k) => typeof o[k] === "boolean")
  );
}

export function parseViews(raw: string | null): SavedView[] {
  if (!raw) return EMPTY;
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter(isView).slice(0, MAX_SAVED_VIEWS) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function read(): SavedView[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVED_VIEWS_KEY);
  } catch {
    return EMPTY;
  }
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheVal = parseViews(raw);
  }
  return cacheVal;
}

function write(list: SavedView[]) {
  try {
    if (list.length) window.localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(list));
    else window.localStorage.removeItem(SAVED_VIEWS_KEY);
  } catch {
    // Storage blocked: the view isn't kept, but the copied link still works.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Same filters, ignoring the page number and layout. */
export function sameFilters(a: ScreenerFilters, b: ScreenerFilters): boolean {
  return (
    a.q === b.q &&
    a.sector === b.sector &&
    a.lang === b.lang &&
    a.sort === b.sort &&
    a.asc === b.asc &&
    a.flagged === b.flagged &&
    a.adult === b.adult &&
    (a.label ?? "") === (b.label ?? "")
  );
}

/** A short name built from the filters, e.g. "Rust · AI & Agents · 24h velocity ↑". */
export function viewName(f: ScreenerFilters, sortLabel: (k: string) => string): string {
  const parts = [
    f.q && `"${f.q}"`,
    f.label && f.label.toUpperCase(),
    f.sector,
    f.lang,
    `${sortLabel(f.sort)}${f.asc ? " ↑" : ""}`,
  ].filter(Boolean);
  return parts.join(" · ").slice(0, 60);
}

/** Adds a view at the front, replacing one with the same filters; keeps the newest 12. */
export function addView(list: SavedView[], v: SavedView): SavedView[] {
  return [v, ...list.filter((x) => !sameFilters(x, v))].slice(0, MAX_SAVED_VIEWS);
}

export function useSavedViews() {
  const views = useSyncExternalStore(subscribe, read, () => EMPTY);
  const save = useCallback((f: ScreenerFilters, name: string) => {
    const v: SavedView = {
      ...f,
      id: Math.random().toString(36).slice(2, 10),
      name,
      at: new Date().toISOString(),
    };
    write(addView(read(), v));
  }, []);
  const remove = useCallback((id: string) => write(read().filter((v) => v.id !== id)), []);
  const clear = useCallback(() => write(EMPTY), []);
  return { views, save, remove, clear };
}

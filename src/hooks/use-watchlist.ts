import { useCallback, useSyncExternalStore } from "react";

// The watchlist is kept on the visitor's device (no accounts).
const KEY = "firstblip:watchlist";
const EMPTY: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

function read(): string[] {
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.list;
  let list = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    list = EMPTY;
  }
  cache = { raw, list };
  return list;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("firstblip:watchlist", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("firstblip:watchlist", cb);
  };
}

export function useWatchlist() {
  const list = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((fullName: string) => {
    const current = read();
    const next = current.includes(fullName)
      ? current.filter((n) => n !== fullName)
      : [...current, fullName].slice(-60);
    window.localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("firstblip:watchlist"));
    return !current.includes(fullName);
  }, []);
  return { list, toggle };
}

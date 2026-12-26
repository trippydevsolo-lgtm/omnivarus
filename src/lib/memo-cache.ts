/**
 * A small in-memory cache for public API reads (Docs #api, "Caching").
 * Each server instance keeps recent answers for a short time, so repeat requests for the
 * same badge, repo or list skip the database. Requests that arrive together share one read.
 * Errors are never kept: the next request tries again. Pure apart from the clock; tested.
 */
type Entry<T> = { at: number; value: T };

export function createMemoCache(opts: { ttlMs: number; max: number; now?: () => number }) {
  const now = opts.now ?? Date.now;
  const store = new Map<string, Entry<unknown>>();
  const inflight = new Map<string, Promise<unknown>>();
  const stats = { hits: 0, misses: 0 };

  async function get<T>(key: string, load: () => Promise<T>, ttlMs = opts.ttlMs): Promise<T> {
    const hit = store.get(key);
    if (hit && now() - hit.at < ttlMs) {
      stats.hits++;
      return hit.value as T;
    }
    const running = inflight.get(key);
    if (running) {
      stats.hits++;
      return running as Promise<T>;
    }
    stats.misses++;
    const p = load()
      .then((value) => {
        store.delete(key);
        store.set(key, { at: now(), value });
        while (store.size > opts.max) {
          const oldest = store.keys().next().value;
          if (oldest === undefined) break;
          store.delete(oldest);
        }
        return value;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  /** Forget one answer, e.g. after a repo was added, so the next read sees it. */
  const forget = (key: string) => {
    store.delete(key);
  };

  return { get, forget, stats, size: () => store.size, clear: () => store.clear() };
}

/** Public API answers: 2 minutes. Readings change at most every few minutes. */
export const API_CACHE_MS = 120_000;
/** The Calls export changes only when a Call is made or checked: 1 minute keeps it close. */
export const CALLS_CACHE_MS = 60_000;

export const publicApiCache = createMemoCache({ ttlMs: API_CACHE_MS, max: 500 });

/**
 * Public page reads (Screener lists, dossiers, Calls, label counts): same rules, own store,
 * so busy pages can't push API answers out. Only public data goes in; nothing per visitor.
 */
export const PAGE_CACHE_MS = 120_000;
export const pageCache = createMemoCache({ ttlMs: PAGE_CACHE_MS, max: 400 });

/** Drop cached dossier, API and embed answers after a repo's stored row changes. */
export function forgetRepoCaches(owner: string, name: string) {
  const key = `${owner.toLowerCase()}/${name.toLowerCase()}`;
  pageCache.forget(`repo:${key}`);
  publicApiCache.forget(`repo:${key}`);
  for (const qday of [0, 1] as const)
    for (const spark of [0, 1] as const) publicApiCache.forget(`embed:${key}:${qday}${spark}`);
}

/** Thrown inside a cached read so a failed answer is never kept. */
export class NotCached extends Error {}

/**
 * A second cache level for the slowest public reads (Status, Homepage, Builders).
 * The in-memory caches live in one server instance, and busy pages run on many, so most
 * visitors still start from cold. Cloudflare's Cache API is shared by every instance in a
 * data centre: an answer one instance worked out is reused by the others until it expires.
 * Only public data goes in, never anything per visitor. If the Cache API is missing or fails,
 * the read simply runs as before. Bump a key's version when the shape of its answer changes,
 * so a new release never reads an old answer.
 */

/** Never served to anyone: a private address used only as a cache key. */
import { mark } from "./server-timing";

const ORIGIN = "https://omnivarus.dev/__shared-cache/";

type CacheLike = {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
};

function sharedStore(): CacheLike | null {
  try {
    const c = (globalThis as { caches?: { default?: CacheLike } }).caches?.default;
    return c ?? null;
  } catch {
    return null;
  }
}

export const sharedStats = { hits: 0, misses: 0, errors: 0 };

/**
 * Read `key` from the shared cache, or run `load` and keep its answer for `ttlMs`.
 * `store` is injectable for tests.
 */
export async function sharedGet<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  store: CacheLike | null = sharedStore(),
): Promise<T> {
  const t0 = performance.now();
  if (!store) {
    const v = await load();
    mark("shared", performance.now() - t0, `${key} none`);
    return v;
  }
  const req = new Request(ORIGIN + encodeURIComponent(key));
  try {
    const hit = await store.match(req);
    if (hit) {
      sharedStats.hits++;
      const v = (await hit.json()) as T;
      mark("shared", performance.now() - t0, `${key} hit`);
      return v;
    }
  } catch {
    sharedStats.errors++;
  }
  sharedStats.misses++;
  const t1 = performance.now();
  const value = await load();
  mark("db", performance.now() - t1, key);
  try {
    const seconds = Math.max(1, Math.floor(ttlMs / 1000));
    await store.put(
      req,
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json",
          "cache-control": `public, max-age=${seconds}`,
        },
      }),
    );
  } catch {
    sharedStats.errors++;
  }
  mark("shared", performance.now() - t0, `${key} miss`);
  return value;
}

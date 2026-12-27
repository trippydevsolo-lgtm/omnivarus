/**
 * Cache-Control values for public read-only GET responses.
 * Hourly catalogue reads stay fresh for five minutes and may be served stale for ten more.
 * Daily Calls files and the static API index last an hour. Errors and private routes never store.
 */
export const HOURLY_CACHE_CONTROL = "public, max-age=300, stale-while-revalidate=600";
export const DAILY_CACHE_CONTROL = "public, max-age=3600";
export const NO_STORE_CACHE_CONTROL = "no-store";

/** Copy a response and mark it uncacheable. Used on jobs, webhooks and error paths. */
export function withNoStore(response: Response): Response {
  try {
    response.headers.set("Cache-Control", NO_STORE_CACHE_CONTROL);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    copy.headers.set("Cache-Control", NO_STORE_CACHE_CONTROL);
    return copy;
  }
}

export function noStoreText(
  body: string,
  status: number,
  extra: Record<string, string> = {},
): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": NO_STORE_CACHE_CONTROL,
      ...extra,
    },
  });
}

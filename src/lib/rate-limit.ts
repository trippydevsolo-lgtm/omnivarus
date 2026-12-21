// GitHub rate-limit watch. Pure: GitHub's numbers in, what the admin page and the warning show out.
// GitHub's /rate_limit endpoint itself never counts against the limit.

export type RateBucket = { limit: number; used: number; remaining: number; reset: number };
export type RateLevel = "ok" | "low" | "out";
export const WATCHED = ["core", "search", "graphql"] as const;
export type WatchedResource = (typeof WATCHED)[number];
export type RateView = { resource: WatchedResource; level: RateLevel } & RateBucket;

/** Below this share of the hourly allowance left, the admin page shows Low and Sentry gets a warning. */
export const LOW_SHARE = 0.2;

function bucket(v: unknown): RateBucket | null {
  if (!v || typeof v !== "object") return null;
  const b = v as Record<string, unknown>;
  const n = (k: string) =>
    typeof b[k] === "number" && Number.isFinite(b[k]) ? (b[k] as number) : NaN;
  const limit = n("limit");
  const remaining = n("remaining");
  const reset = n("reset");
  if (!(limit > 0) || !(remaining >= 0) || !(reset > 0)) return null;
  const used = Number.isFinite(n("used")) ? n("used") : Math.max(0, limit - remaining);
  return { limit, used, remaining, reset };
}

export function rateLevel(b: RateBucket): RateLevel {
  if (b.remaining <= 0) return "out";
  return b.remaining / b.limit < LOW_SHARE ? "low" : "ok";
}

/** The core, search and GraphQL buckets from a /rate_limit answer. Missing or broken ones are left out. */
export function readRateLimit(body: unknown): RateView[] {
  const resources = (body as { resources?: Record<string, unknown> } | null)?.resources;
  if (!resources || typeof resources !== "object") return [];
  const out: RateView[] = [];
  for (const resource of WATCHED) {
    const b = bucket(resources[resource]);
    if (b) out.push({ resource, level: rateLevel(b), ...b });
  }
  return out;
}

/** The bucket a normal GitHub answer reports in its x-ratelimit-* headers, or null. */
export function fromHeaders(
  headers: Pick<Headers, "get">,
): ({ resource: string } & RateBucket) | null {
  const b = bucket({
    limit: Number(headers.get("x-ratelimit-limit") ?? NaN),
    used: Number(headers.get("x-ratelimit-used") ?? NaN),
    remaining: Number(headers.get("x-ratelimit-remaining") ?? NaN),
    reset: Number(headers.get("x-ratelimit-reset") ?? NaN),
  });
  if (!b) return null;
  return { resource: headers.get("x-ratelimit-resource") || "core", ...b };
}

const hhmm = (reset: number) => new Date(reset * 1000).toISOString().slice(11, 16);

/** One plain line for a warning: which limit, how much is left and when it resets (UTC). */
export function warningText(v: RateView): string {
  const name = v.resource === "graphql" ? "GraphQL" : v.resource;
  return v.level === "out"
    ? `GitHub ${name} rate limit used up (${v.limit} an hour); resets at ${hhmm(v.reset)} UTC`
    : `GitHub ${name} rate limit low: ${v.remaining} of ${v.limit} left; resets at ${hhmm(v.reset)} UTC`;
}

/**
 * Which buckets to warn about now: Low or Out ones not already warned about in the same reset
 * window. `warned` maps resource to the reset time it was last warned for and is updated in place.
 */
export function toWarn(views: RateView[], warned: Map<string, number>): RateView[] {
  const due: RateView[] = [];
  for (const v of views) {
    if (v.level === "ok") continue;
    if (warned.get(v.resource) === v.reset) continue;
    warned.set(v.resource, v.reset);
    due.push(v);
  }
  return due;
}

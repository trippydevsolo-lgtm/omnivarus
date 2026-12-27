/**
 * Free public API, version 1: the JSON shapes, built from stored rows. Pure and tested.
 * Rules carried over from the site: no measured growth means no momentum number,
 * Early Signal stays hidden for its first 7 days, estimates are marked as estimates.
 */
import { earlyView } from "@/lib/early";
import { HOURLY_CACHE_CONTROL, NO_STORE_CACHE_CONTROL } from "@/lib/http-cache";
import { pqGrade } from "@/lib/pq";
import { SECTOR_NAMES } from "@/lib/sectors";
import { classifySignal, hasGrowthEvidence } from "@/lib/signals";

export const API_VERSION = 1;
export const API_LIMIT_MAX = 100;
export const API_SORTS = ["momentum", "early", "stars"] as const;
export type ApiSort = (typeof API_SORTS)[number];

export type ApiRow = {
  full_name: string;
  owner: string;
  name: string;
  description: string | null;
  language: string | null;
  topics: string[] | null;
  license: string | null;
  sector: string | null;
  stars: number;
  forks: number;
  fetched_at: string | null;
  v1h: number;
  v24h: number;
  v7d: number;
  v1h_measured: boolean;
  v24h_measured: boolean;
  v7d_measured: boolean;
  momentum: number;
  early_score: number | null;
  early_prev: number | null;
  early_days: number;
  early_conf: number | null;
};

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const windowOf = (value: number, measured: boolean) => ({
  percent: round(value),
  measured,
});

/** One repo as the API returns it. `qday` is undefined when never scanned. */
export function apiRepo(
  r: ApiRow,
  origin: string,
  qday?: { score: number | null; scanned_at: string },
) {
  const growth = hasGrowthEvidence(r);
  const early = earlyView(r);
  return {
    full_name: r.full_name,
    url: `${origin}/repo/${r.owner}/${r.name}`,
    github: `https://github.com/${r.full_name}`,
    description: r.description,
    language: r.language,
    topics: r.topics ?? [],
    license: r.license,
    sector: r.sector,
    stars: r.stars,
    forks: r.forks,
    read_at: r.fetched_at,
    growth: {
      "1h": windowOf(r.v1h, r.v1h_measured),
      "24h": windowOf(r.v24h, r.v24h_measured),
      "7d": windowOf(r.v7d, r.v7d_measured),
    },
    momentum: growth ? round(r.momentum, 1) : null,
    signal: classifySignal(r).toLowerCase(),
    early_signal:
      early.state === "warming"
        ? { state: "warming_up", day: early.day }
        : early.state === "thin"
          ? { state: "insufficient_evidence", coverage: round(early.coverage, 2) }
          : {
              state: "ready",
              score: early.score,
              confidence: early.confidence,
              direction: early.direction,
              band: early.band.toLowerCase(),
            },
    qday: qday
      ? { score: qday.score, grade: pqGrade(qday.score), scanned_at: qday.scanned_at }
      : null,
  };
}

/** Reads limit and sort from a query string, clamped to what the API allows. */
export function parseListParams(q: URLSearchParams): {
  limit: number;
  sort: ApiSort;
  sector: string | null;
  /** The sector asked for when it matches no sector, so the route can say so instead of an empty list. */
  unknownSector?: string;
} {
  const n = Number.parseInt(q.get("limit") ?? "", 10);
  const limit = Number.isFinite(n) ? Math.min(API_LIMIT_MAX, Math.max(1, n)) : 25;
  const s = q.get("sort");
  const sort = (API_SORTS as readonly string[]).includes(s ?? "") ? (s as ApiSort) : "momentum";
  const asked = q.get("sector")?.trim().slice(0, 60) || null;
  // Sector names match whatever their case ("rust" finds Rust); one that matches none is reported.
  const sector = asked
    ? (SECTOR_NAMES.find((s) => s.toLowerCase() === asked.toLowerCase()) ?? null)
    : null;
  return asked && !sector
    ? { limit, sort, sector: null, unknownSector: asked }
    : { limit, sort, sector };
}

export const apiHeaders = (cacheControl = HOURLY_CACHE_CONTROL) => ({
  "Cache-Control": cacheControl,
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
});

export const apiError = (status: number, error: string) =>
  Response.json({ v: API_VERSION, error }, { status, headers: apiHeaders(NO_STORE_CACHE_CONTROL) });

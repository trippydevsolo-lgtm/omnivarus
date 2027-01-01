// Sitemap index and child files. Pure XML and paging rules; the routes read stored rows only.
import { repoPath, xmlEsc, xmlResponse } from "@/lib/feeds";
import { SECTOR_NAMES } from "@/lib/sectors";

/** PostgREST returns at most 1,000 rows per request, so each repo file stays at that size. */
export const REPO_SITEMAP_PAGE_SIZE = 1000;

/** Hourly readings rewrite fetched_at, so sitemaps cache for an hour and omit lastmod. */
export const SITEMAP_CACHE_CONTROL = "public, max-age=3600";

const SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9";

// Public pages only. Sign-in, profile, watchlist and admin pages are left out on purpose.
export const SITEMAP_PAGES = [
  "/",
  "/screener",
  "/calls",
  "/calls/board",
  "/calls/called",
  "/calls/results",
  "/calls/finds",
  "/calls/record",
  "/calls/method",
  "/compare",
  "/authors",
  "/graph",
  "/scanner",
  "/qday",
  "/qday/leaderboard",
  "/community",
  "/community/rooms",
  "/roadmap",
  "/roadmap/ideas",
  "/roadmap/requests",
  "/changelog",
  "/changelog/method",
  "/status",
  "/badge",
  "/movers",
  "/sectors",
  "/docs",
  "/docs/signals",
  "/docs/dossier",
  "/docs/safety",
  "/docs/pages",
  "/docs/more",
  "/github-repository-analytics",
  "/terms",
  "/privacy",
  "/cookies",
  "/disclaimer",
  "/takedown",
  "/contact",
  "/about",
  "/developers",
  "/support",
  "/pricing",
  "/partners",
] as const;

/** How many /sitemaps/repos/<n>.xml files the index should list. */
export function repoSitemapFileCount(listedCount: number): number {
  if (listedCount <= 0) return 0;
  return Math.ceil(listedCount / REPO_SITEMAP_PAGE_SIZE);
}

/** Inclusive PostgREST range for repo file n (n starts at 1). */
export function repoSitemapRange(n: number): { from: number; to: number } {
  const from = (n - 1) * REPO_SITEMAP_PAGE_SIZE;
  return { from, to: from + REPO_SITEMAP_PAGE_SIZE - 1 };
}

/** Page numbers start at 1 and have no leading zeros. Anything else is out of range. */
export function parseRepoSitemapPage(raw: string): number | null {
  return /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : null;
}

export function sitemapResponse(body: string): Response {
  return xmlResponse(body, "application/xml", SITEMAP_CACHE_CONTROL);
}

export function sitemapNotFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

/** A failed stored read must not be cached as an empty or missing sitemap. */
export function sitemapUnavailable(): Response {
  return new Response("Sitemap unavailable", {
    status: 503,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "retry-after": "300",
    },
  });
}

export function sitemapIndexXml(origin: string, listedCount: number): string {
  const files = repoSitemapFileCount(listedCount);
  const locs = [
    `${origin}/sitemaps/pages.xml`,
    ...Array.from({ length: files }, (_, i) => `${origin}/sitemaps/repos/${i + 1}.xml`),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="${SITEMAP_NS}">
${locs.map((loc) => `<sitemap><loc>${xmlEsc(loc)}</loc></sitemap>`).join("\n")}
</sitemapindex>`;
}

export function pagesSitemapXml(origin: string, callCount: number): string {
  const calls = Math.min(Math.max(callCount, 0), 5000);
  const locs = [
    ...SITEMAP_PAGES.map((p) => `${origin}${p}`),
    // Each Call's receipt page, /calls/1 onward.
    ...Array.from({ length: calls }, (_, i) => `${origin}/calls/${i + 1}`),
    ...SECTOR_NAMES.map((s) => `${origin}/sector/${encodeURIComponent(s)}`),
  ];
  return urlsetXml(locs);
}

export function reposSitemapXml(origin: string, fullNames: string[]): string {
  return urlsetXml(fullNames.map((name) => `${origin}${repoPath(name)}`));
}

function urlsetXml(locs: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="${SITEMAP_NS}">
${locs.map((loc) => `<url><loc>${xmlEsc(loc)}</loc></url>`).join("\n")}
</urlset>`;
}

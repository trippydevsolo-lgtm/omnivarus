import { createFileRoute } from "@tanstack/react-router";

import { ADULT_FILTER } from "@/lib/adult";
import { originOf, repoPath, xmlEsc, xmlResponse } from "@/lib/feeds";
import { publicDb } from "@/lib/radar.server";
import { SECTOR_NAMES } from "@/lib/sectors";

// Public pages only. Sign-in, profile, watchlist and admin pages are left out on purpose.
const PAGES = [
  "/",
  "/screener",
  "/calls",
  "/compare",
  "/authors",
  "/followers",
  "/graph",
  "/scanner",
  "/qday/",
  "/qday/leaderboard",
  "/community",
  "/roadmap",
  "/changelog",
  "/status",
  "/docs",
  "/github-repository-analytics",
  "/terms",
  "/privacy",
  "/cookies",
  "/disclaimer",
  "/takedown",
  "/contact",
];

// Reads stored data only; never starts a GitHub lookup. Flagged and likely adult repos are left out,
// as they are from every public list.
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = originOf(request);
        const { data } = await publicDb()
          .from("repos")
          .select("full_name, fetched_at")
          .eq("flagged", false)
          .not("full_name", "imatch", ADULT_FILTER.name)
          .or(ADULT_FILTER.description)
          .not("topics", "ov", ADULT_FILTER.topics)
          .order("momentum", { ascending: false })
          .limit(2000);
        const urls = [
          ...PAGES.map((p) => ({ loc: `${origin}${p}`, lastmod: null as string | null })),
          ...SECTOR_NAMES.map((s) => ({
            loc: `${origin}/sector/${encodeURIComponent(s)}`,
            lastmod: null,
          })),
          ...(data ?? []).map((r) => ({
            loc: `${origin}${repoPath(r.full_name)}`,
            lastmod: r.fetched_at,
          })),
        ];
        const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `<url><loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ""}</url>`,
  )
  .join("\n")}
</urlset>`;
        return xmlResponse(body, "application/xml");
      },
    },
  },
});

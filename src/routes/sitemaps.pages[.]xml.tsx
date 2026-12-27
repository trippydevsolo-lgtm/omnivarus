import { createFileRoute } from "@tanstack/react-router";

import { pagesSitemapGET } from "@/lib/sitemap.server";

// Static pages, sector pages and Call receipts. Same list as the old single sitemap, without repos.
export const Route = createFileRoute("/sitemaps/pages.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => pagesSitemapGET(request),
    },
  },
});

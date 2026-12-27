import { createFileRoute } from "@tanstack/react-router";

import { sitemapIndexGET } from "@/lib/sitemap.server";

// Sitemap index: /sitemaps/pages.xml plus /sitemaps/repos/<n>.xml (1,000 repos each).
// Reads stored data only; never starts a GitHub lookup.
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => sitemapIndexGET(request),
    },
  },
});

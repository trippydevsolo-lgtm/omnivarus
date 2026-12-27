import { createFileRoute } from "@tanstack/react-router";

import { reposSitemapGET } from "@/lib/sitemap.server";

// Public repos, 1,000 per file, n starting at 1. Flagged and likely adult repos stay out.
// Ordered by id so a repo does not jump between files when momentum changes.
export const Route = createFileRoute("/sitemaps/repos/{$n}.xml")({
  server: {
    handlers: {
      GET: async ({ request, params }) => reposSitemapGET(request, params.n),
    },
  },
});

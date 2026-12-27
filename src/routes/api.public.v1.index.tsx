import { docsHref } from "@/lib/docs-topics";
import { createFileRoute } from "@tanstack/react-router";

import { SITE_ORIGIN } from "@/lib/feeds";
import { DAILY_CACHE_CONTROL } from "@/lib/http-cache";
import { API_LIMIT_MAX, API_SORTS, API_VERSION, apiHeaders } from "@/lib/public-api";

// Public API v1: what's here. Free, read-only, no key.
export const Route = createFileRoute("/api/public/v1/")({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          {
            v: API_VERSION,
            docs: `${SITE_ORIGIN}${docsHref("api")}`,
            endpoints: {
              repo: `${SITE_ORIGIN}/api/public/v1/repos/{owner}/{name}`,
              signals: `${SITE_ORIGIN}/api/public/v1/signals?sort=${API_SORTS.join("|")}&limit=1..${API_LIMIT_MAX}&sector={name}`,
              calls: `${SITE_ORIGIN}/api/public/v1/calls`,
            },
            notes: [
              "Stored readings only: a request never calls GitHub.",
              "momentum is null until growth has been measured; growth windows say whether they are measured or estimated.",
              "Not financial or security advice. See the Terms.",
            ],
          },
          { headers: apiHeaders(DAILY_CACHE_CONTROL) },
        ),
    },
  },
});

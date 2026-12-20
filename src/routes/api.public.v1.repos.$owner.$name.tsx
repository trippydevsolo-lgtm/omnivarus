import { createFileRoute } from "@tanstack/react-router";

import { SITE_ORIGIN } from "@/lib/feeds";
import { API_VERSION, apiError, apiHeaders, apiRepo } from "@/lib/public-api";
import { apiLoadRepo } from "@/lib/public-api.server";

// Public API v1: one repo's stored readings, signals and Q-Day report. Never calls GitHub (Docs #api).
export const Route = createFileRoute("/api/public/v1/repos/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const found = await apiLoadRepo(params.owner, params.name);
          if (!found) return apiError(404, "Not tracked, or hidden by the malware rules");
          return Response.json(
            {
              v: API_VERSION,
              repo: { ...apiRepo(found.row, SITE_ORIGIN, found.qday), adult: found.adult },
            },
            { headers: apiHeaders() },
          );
        } catch (error) {
          console.error("API repo failed", error);
          return apiError(503, "Readings could not be loaded");
        }
      },
    },
  },
});

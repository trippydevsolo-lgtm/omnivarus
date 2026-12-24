import { createFileRoute } from "@tanstack/react-router";

import { SITE_ORIGIN } from "@/lib/feeds";
import { API_VERSION, apiError, apiHeaders, apiRepo, parseListParams } from "@/lib/public-api";
import { apiLoadSignals } from "@/lib/public-api.server";
import { SECTOR_NAMES } from "@/lib/sectors";

// Public API v1: the top of the radar. ?sort=momentum|early|stars &limit=1..100 &sector=Name
export const Route = createFileRoute("/api/public/v1/signals")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { unknownSector, ...params } = parseListParams(new URL(request.url).searchParams);
        if (unknownSector !== undefined)
          return apiError(400, `Unknown sector. Use one of: ${SECTOR_NAMES.join(", ")}`);
        try {
          const rows = await apiLoadSignals(params);
          return Response.json(
            {
              v: API_VERSION,
              ...params,
              count: rows.length,
              repos: rows.map((r) => apiRepo(r, SITE_ORIGIN)),
            },
            { headers: apiHeaders() },
          );
        } catch (error) {
          console.error("API signals failed", error);
          return apiError(503, "Readings could not be loaded");
        }
      },
    },
  },
});

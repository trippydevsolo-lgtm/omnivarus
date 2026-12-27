import { createFileRoute } from "@tanstack/react-router";

import { LEDGER_FORMAT, LEDGER_VERSION } from "@/lib/calls-ledger";
import { loadCallRecords } from "@/lib/calls-ledger.server";
import { CALLS_CACHE_MS, publicApiCache } from "@/lib/memo-cache";
import { DAILY_CACHE_CONTROL } from "@/lib/http-cache";
import { API_VERSION, apiError, apiHeaders } from "@/lib/public-api";

// Public API v1: every Call as stored, the same rows as /api/public/calls.json (Docs #calls-proof).
export const Route = createFileRoute("/api/public/v1/calls")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const calls = await publicApiCache.get("calls", loadCallRecords, CALLS_CACHE_MS);
          return Response.json(
            {
              v: API_VERSION,
              format: `${LEDGER_FORMAT}-export`,
              ledger_v: LEDGER_VERSION,
              count: calls.length,
              calls,
            },
            { headers: apiHeaders(DAILY_CACHE_CONTROL) },
          );
        } catch (error) {
          console.error("API calls failed", error);
          return apiError(503, "Calls could not be read");
        }
      },
    },
  },
});

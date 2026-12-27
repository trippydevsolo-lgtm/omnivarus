import { createFileRoute } from "@tanstack/react-router";

import { LEDGER_FORMAT, LEDGER_VERSION } from "@/lib/calls-ledger";
import { loadCallRecords } from "@/lib/calls-ledger.server";
import { DAILY_CACHE_CONTROL, NO_STORE_CACHE_CONTROL } from "@/lib/http-cache";
import { CALLS_CACHE_MS, publicApiCache } from "@/lib/memo-cache";

// Every Call exactly as stored, so anyone can recompute the daily fingerprints (Docs #calls-proof).
// Public data only: the same rows the Called it page shows.
export const Route = createFileRoute("/api/public/calls.json")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const calls = await publicApiCache.get("calls", loadCallRecords, CALLS_CACHE_MS);
          return Response.json(
            { format: `${LEDGER_FORMAT}-export`, v: LEDGER_VERSION, count: calls.length, calls },
            {
              headers: {
                "Cache-Control": DAILY_CACHE_CONTROL,
                "Access-Control-Allow-Origin": "*",
              },
            },
          );
        } catch (error) {
          console.error("Calls export failed", error);
          return Response.json(
            { error: "Calls could not be read" },
            { status: 503, headers: { "Cache-Control": NO_STORE_CACHE_CONTROL } },
          );
        }
      },
    },
  },
});

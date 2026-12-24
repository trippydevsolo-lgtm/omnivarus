import { createFileRoute } from "@tanstack/react-router";

import { createAddLimit } from "@/lib/add-limit";
import { SITE_ORIGIN } from "@/lib/feeds";
import { loadScreenerExport } from "@/lib/radar.functions";
import { CSV_MAX_ROWS, csvFileName, parseCsvParams, toScreenerCsv } from "@/lib/screener-csv";

// Screener CSV: /api/public/screener.csv with the Screener's own filters (q, sector, lang, sort,
// asc, flagged, adult). Public stored readings only, up to 500 rows. Limited per visitor address.
const allow = createAddLimit({ max: 30, users: 5_000 });

export const Route = createFileRoute("/api/public/screener.csv")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const ip =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        if (!allow(ip)) {
          return new Response("Too many downloads. Try again in an hour.\n", {
            status: 429,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "3600" },
          });
        }
        const f = parseCsvParams(new URL(request.url).searchParams);
        try {
          const { rows } = await loadScreenerExport(f, CSV_MAX_ROWS);
          const day = new Date().toISOString().slice(0, 10);
          return new Response(toScreenerCsv(rows, SITE_ORIGIN), {
            headers: {
              "Content-Type": "text/csv; charset=utf-8",
              "Content-Disposition": `attachment; filename="${csvFileName(f, day)}"`,
              "Cache-Control": "public, max-age=120",
              "X-Robots-Tag": "noindex",
            },
          });
        } catch (error) {
          console.error("Screener CSV failed", error);
          return new Response("The screener could not be read. Try again shortly.\n", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      },
    },
  },
});

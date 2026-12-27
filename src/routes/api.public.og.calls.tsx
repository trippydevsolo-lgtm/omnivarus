import { createFileRoute } from "@tanstack/react-router";

import { hitRecord } from "@/lib/early";
import { noStoreText } from "@/lib/http-cache";
import { callsCardSvg } from "@/lib/og-card";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { publicDb } from "@/lib/radar.server";

// Link-preview picture for the Calls page, with the same hit counts the page shows.
export const Route = createFileRoute("/api/public/og/calls")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { data, error } = await publicDb()
            .from("calls")
            .select("stars_at_call, stars_7d, stars_30d, checked_7d_at, checked_30d_at")
            .order("called_at", { ascending: false })
            .limit(1000);
          if (error) throw new Error(error.message);
          return pngResponse(await svgToPng(callsCardSvg(hitRecord(data ?? []))));
        } catch (error) {
          console.error("Calls preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

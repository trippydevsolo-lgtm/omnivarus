import { createFileRoute } from "@tanstack/react-router";

import { noStoreText } from "@/lib/http-cache";
import { sectorsCardSvg } from "@/lib/og-card";
import { sectorsCardData } from "@/lib/og-data.server";
import { pngResponse, svgToPng } from "@/lib/og-image.server";

// Link-preview picture for the Sectors page: the sector count and the three hottest sectors.
export const Route = createFileRoute("/api/public/og/sectors")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return pngResponse(await svgToPng(sectorsCardSvg(await sectorsCardData())));
        } catch (error) {
          console.error("Sectors preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

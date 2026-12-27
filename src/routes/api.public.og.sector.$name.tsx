import { createFileRoute } from "@tanstack/react-router";

import { noStoreText } from "@/lib/http-cache";
import { sectorCardSvg } from "@/lib/og-card";
import { sectorCardData } from "@/lib/og-data.server";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { SECTOR_NAMES } from "@/lib/sectors";

// Link-preview picture for a sector page. Unknown sector names are 404; a failed read is 503.
export const Route = createFileRoute("/api/public/og/sector/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!SECTOR_NAMES.includes(params.name)) return noStoreText("Unknown sector", 404);
        try {
          return pngResponse(await svgToPng(sectorCardSvg(await sectorCardData(params.name))));
        } catch (error) {
          console.error("Sector preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

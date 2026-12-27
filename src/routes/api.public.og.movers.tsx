import { createFileRoute } from "@tanstack/react-router";

import { noStoreText } from "@/lib/http-cache";
import { moversCardSvg } from "@/lib/og-card";
import { moversCardData } from "@/lib/og-data.server";
import { pngResponse, svgToPng } from "@/lib/og-image.server";

// Link-preview picture for Weekly movers: the top four by stars gained in a measured 7 days.
export const Route = createFileRoute("/api/public/og/movers")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return pngResponse(await svgToPng(moversCardSvg(await moversCardData())));
        } catch (error) {
          console.error("Movers preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

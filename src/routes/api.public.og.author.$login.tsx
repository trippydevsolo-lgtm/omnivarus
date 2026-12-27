import { createFileRoute } from "@tanstack/react-router";

import { noStoreText } from "@/lib/http-cache";
import { builderCardSvg } from "@/lib/og-card";
import { builderCardData } from "@/lib/og-data.server";
import { pngResponse, svgToPng } from "@/lib/og-image.server";

// Link-preview picture for a Builder profile, from stored readings only.
// A login with no listed repos gets the plain card; a failed read answers 503 and is not cached.
export const Route = createFileRoute("/api/public/og/author/$login")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const card = (await builderCardData(params.login)) ?? {
            login: params.login.slice(0, 100),
            repos: 0,
            stars: "0",
            topRepo: null,
            gained7: null,
          };
          return pngResponse(await svgToPng(builderCardSvg(card)));
        } catch (error) {
          console.error("Builder preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

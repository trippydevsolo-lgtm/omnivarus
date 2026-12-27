import { createFileRoute } from "@tanstack/react-router";

import { homeCardSvg } from "@/lib/og-card";
import { noStoreText } from "@/lib/http-cache";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { publicDb } from "@/lib/radar.server";
import { SECTOR_NAMES } from "@/lib/sectors";

// Link-preview picture for the home page, so a shared omnivarus.dev link shows the headline
// and live counts instead of a shrunken screenshot of the whole page.
export const Route = createFileRoute("/api/public/og/home")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const db = publicDb();
          const [repos, calls] = await Promise.all([
            db.from("repos_listed").select("id", { count: "exact", head: true }),
            db.from("calls").select("id", { count: "exact", head: true }),
          ]);
          if (repos.error || calls.error) throw new Error("Home preview unavailable");
          return pngResponse(
            await svgToPng(
              homeCardSvg({
                repos: repos.count ?? 0,
                sectors: SECTOR_NAMES.length,
                calls: calls.count ?? 0,
              }),
            ),
          );
        } catch (error) {
          console.error("Home preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

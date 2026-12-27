import { createFileRoute } from "@tanstack/react-router";

import { isAdult } from "@/lib/adult";
import { noStoreText } from "@/lib/http-cache";
import { compareCardSvg } from "@/lib/og-card";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { publicDb } from "@/lib/radar.server";
import { formatCompact, formatVelocity } from "@/lib/signals";

// Link-preview picture for a comparison (/compare?a=…&b=…). Reads stored readings only and never
// starts a GitHub lookup. Untracked, flagged and adult repos are left off the picture.
const VALID = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;

export const Route = createFileRoute("/api/public/og/compare")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const q = new URL(request.url).searchParams;
          const wanted = [...new Set(["a", "b", "c", "d"].map((k) => (q.get(k) ?? "").trim()))]
            .filter((s) => VALID.test(s))
            .slice(0, 4);
          const found = await Promise.all(
            wanted.map(async (full) => {
              const { data, error } = await publicDb()
                .from("repos")
                .select("full_name, description, topics, stars, v7d, v7d_measured, flagged")
                .ilike(
                  "full_name",
                  full.replace(/[\\%_]/g, (c) => `\\${c}`),
                )
                .maybeSingle();
              if (error) throw new Error(error.message);
              return data && !data.flagged && !isAdult(data) ? data : null;
            }),
          );
          const repos = found
            .filter((r): r is NonNullable<typeof r> => r !== null)
            .map((r) => ({
              fullName: r.full_name,
              stars: formatCompact(r.stars),
              growth7: r.v7d_measured ? formatVelocity(r.v7d, true) : "Warming up",
            }));
          return pngResponse(await svgToPng(compareCardSvg({ repos })));
        } catch (error) {
          console.error("Compare preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

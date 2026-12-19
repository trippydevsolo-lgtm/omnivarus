import { createFileRoute } from "@tanstack/react-router";

import { repoCardSvg } from "@/lib/og-card";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { publicDb } from "@/lib/radar.server";
import { formatCompact, formatVelocity, hasGrowthEvidence } from "@/lib/signals";

// Link-preview picture for a dossier. Reads stored readings only; never starts a GitHub lookup.
// A repo that isn't tracked, or is hidden by the malware or adult rules, gets the plain card.
export const Route = createFileRoute("/api/public/og/repo/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const valid = /^[A-Za-z0-9_.-]{1,100}$/;
        let card = repoCardSvg({
          fullName: `${params.owner}/${params.name}`.slice(0, 120),
          description: "Not on the radar yet.",
          stats: [],
        });
        if (valid.test(params.owner) && valid.test(params.name)) {
          const full = `${params.owner}/${params.name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
          const { data } = await publicDb()
            .from("repos")
            .select(
              "full_name, description, language, stars, forks, momentum, v24h, v1h_measured, v24h_measured, v7d_measured, flagged",
            )
            .ilike("full_name", full)
            .maybeSingle();
          if (data && !data.flagged) {
            const growth = hasGrowthEvidence(data);
            card = repoCardSvg({
              fullName: data.full_name,
              description: data.description,
              stats: [
                ["Momentum", growth ? data.momentum.toFixed(1) : "Warming up"],
                ["Stars", formatCompact(data.stars)],
                ["Stars 24h", data.v24h_measured ? formatVelocity(data.v24h, true) : "Not yet"],
                ["Language", data.language ?? "—"],
              ],
            });
          }
        }
        return pngResponse(await svgToPng(card));
      },
    },
  },
});

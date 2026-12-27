import { createFileRoute } from "@tanstack/react-router";

import { callDay, loadRepoCall } from "@/lib/call-stamp.server";
import { noStoreText } from "@/lib/http-cache";
import { repoCardSvg } from "@/lib/og-card";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { publicDb } from "@/lib/radar.server";
import { formatCompact, formatVelocity, hasGrowthEvidence, fixed1 } from "@/lib/signals";

// Link-preview picture for a dossier. Reads stored readings only; never starts a GitHub lookup.
// A repo that isn't tracked, or is hidden by the malware or adult rules, gets the plain card.
export const Route = createFileRoute("/api/public/og/repo/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const valid = /^[A-Za-z0-9_.-]{1,100}$/;
          let card = repoCardSvg({
            fullName: `${params.owner}/${params.name}`.slice(0, 120),
            description: "Not on the radar yet.",
            stats: [],
          });
          if (valid.test(params.owner) && valid.test(params.name)) {
            const full = `${params.owner}/${params.name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
            const { data, error } = await publicDb()
              .from("repos")
              .select(
                "id, full_name, description, stars, momentum, v7d, v24h, v1h_measured, v24h_measured, v7d_measured, early_score, early_days, flagged",
              )
              .ilike("full_name", full)
              .maybeSingle();
            if (error) throw new Error(error.message);
            if (data && !data.flagged) {
              const growth = hasGrowthEvidence(data);
              const call = await loadRepoCall(data.id);
              // Measured facts only. Early Signal shows once the repo has its 7 days of readings.
              const scored = data.early_score !== null && (data.early_days ?? 0) >= 7;
              card = repoCardSvg({
                fullName: data.full_name,
                description: data.description,
                stats: [
                  ["Stars", formatCompact(data.stars)],
                  [
                    "7-day growth",
                    data.v7d_measured ? formatVelocity(data.v7d, true) : "Warming up",
                  ],
                  ["Early Signal", scored ? String(data.early_score) : "Warming up"],
                  ["Momentum", growth ? fixed1(data.momentum) : "Warming up"],
                ],
                call: call && {
                  n: call.n,
                  calledAt: callDay(call.called_at),
                  starsAtCall: formatCompact(call.stars_at_call),
                  sinceCall:
                    call.stars_at_call > 0
                      ? `${data.stars >= call.stars_at_call ? "+" : "−"}${(
                          (Math.abs(data.stars - call.stars_at_call) / call.stars_at_call) *
                          100
                        ).toFixed(1)}%`
                      : null,
                  result7: call.result7,
                },
              });
            }
          }
          return pngResponse(await svgToPng(card));
        } catch (error) {
          console.error("Repo preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

import { badgeSvg, badgeValue, isMetric } from "@/lib/embed";
import { embedHeaders, loadEmbedRepo } from "@/lib/embed.server";
import { noStoreText } from "@/lib/http-cache";

// Public README badge. Reads stored readings only; never starts a GitHub lookup.
// ?metric=momentum (default) | growth | signal | qday, ?style=flat for the Shields.io look.
export const Route = createFileRoute("/api/public/badge/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          const q = new URL(request.url).searchParams;
          const metricParam = q.get("metric");
          const metric = isMetric(metricParam) ? metricParam : "momentum";
          const repo = await loadEmbedRepo(params.owner, params.name, { qday: metric === "qday" });
          const svg = badgeSvg(badgeValue(repo, metric), q.get("style") === "flat");
          return new Response(svg, { headers: embedHeaders("image/svg+xml; charset=utf-8") });
        } catch (error) {
          console.error("Badge failed", error);
          return noStoreText("Badge unavailable", 503);
        }
      },
    },
  },
});

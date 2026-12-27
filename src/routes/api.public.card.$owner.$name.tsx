import { createFileRoute } from "@tanstack/react-router";

import { parseTheme, repoCardEmbedSvg } from "@/lib/embed";
import { embedHeaders, loadEmbedRepo } from "@/lib/embed.server";
import { noStoreText } from "@/lib/http-cache";

// A repo card as SVG for READMEs and docs, where iframes can't run. ?theme=light for light pages.
// Stored readings only; hidden or untracked repos get the plain card.
export const Route = createFileRoute("/api/public/card/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          const theme = parseTheme(new URL(request.url).searchParams.get("theme"));
          const repo = await loadEmbedRepo(params.owner, params.name, { qday: true, spark: true });
          const svg = repoCardEmbedSvg(
            repo?.full_name ?? `${params.owner}/${params.name}`.slice(0, 120),
            repo,
            theme,
          );
          return new Response(svg, { headers: embedHeaders("image/svg+xml; charset=utf-8") });
        } catch (error) {
          console.error("Card failed", error);
          return noStoreText("Card unavailable", 503);
        }
      },
    },
  },
});

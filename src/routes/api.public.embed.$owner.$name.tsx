import { createFileRoute } from "@tanstack/react-router";

import { parseTheme, widgetHtml } from "@/lib/embed";
import { embedHeaders, loadEmbedRepo } from "@/lib/embed.server";
import { SITE_ORIGIN } from "@/lib/feeds";
import { noStoreText } from "@/lib/http-cache";

// The widget other sites put in an iframe. No script, no cookies; any site may frame it.
// Stored readings only; hidden or untracked repos show the name and nothing else.
export const Route = createFileRoute("/api/public/embed/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        try {
          const theme = parseTheme(new URL(request.url).searchParams.get("theme"));
          const repo = await loadEmbedRepo(params.owner, params.name, { qday: true, spark: true });
          const html = widgetHtml(
            repo?.full_name ?? `${params.owner}/${params.name}`.slice(0, 120),
            repo,
            theme,
            SITE_ORIGIN,
          );
          return new Response(html, {
            headers: {
              ...embedHeaders("text/html; charset=utf-8"),
              "content-security-policy":
                "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors *",
              "referrer-policy": "no-referrer",
            },
          });
        } catch (error) {
          console.error("Widget failed", error);
          return noStoreText("Widget unavailable", 503);
        }
      },
    },
  },
});

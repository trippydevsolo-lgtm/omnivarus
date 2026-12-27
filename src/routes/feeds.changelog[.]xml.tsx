import { createFileRoute } from "@tanstack/react-router";

import { METHOD_CHANGES, PRODUCT_CHANGES } from "@/lib/changelog";
import { originOf, rss, xmlResponse } from "@/lib/feeds";
import { DAILY_CACHE_CONTROL, noStoreText } from "@/lib/http-cache";

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const Route = createFileRoute("/feeds/changelog.xml")({
  server: {
    handlers: {
      GET: ({ request }) => {
        try {
          const origin = originOf(request);
          const items = [
            ...PRODUCT_CHANGES.map((e) => ({ ...e, kind: "What's new", anchor: "whats-new" })),
            ...METHOD_CHANGES.map((e) => ({ ...e, kind: "Method change", anchor: "method" })),
          ]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((e) => ({
              title: e.kind === "Method change" ? `Method change: ${e.title}` : e.title,
              link: `${origin}/changelog#${e.anchor}`,
              guid: `changelog-${e.date}-${slug(e.title)}`,
              date: `${e.date}T00:00:00Z`,
              body: e.body,
              category: e.kind,
            }));
          return xmlResponse(
            rss({
              origin,
              path: "/feeds/changelog.xml",
              title: "Omnivarus changelog",
              description:
                "What shipped on Omnivarus, and every dated change to its rules, thresholds and data sources.",
              items,
            }),
            "application/rss+xml",
            DAILY_CACHE_CONTROL,
          );
        } catch (error) {
          console.error("Changelog feed failed", error);
          return noStoreText("Feed unavailable", 503);
        }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { CommunityPage } from "@/components/community-page";

// /community is the latest posts; the sector rooms and busiest rooms have their own page.
export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Community — repo discussions and sector rooms · Omnivarus" },
      {
        name: "description",
        content:
          "Talk about what's breaking out in open source: a discussion on every repository and a room for every sector.",
      },
      { property: "og:title", content: previewText("Community — Omnivarus") },
      {
        property: "og:description",
        content: previewText("A discussion on every repository and a room for every sector."),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <CommunityPage tab="posts" />,
});

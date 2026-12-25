import { createFileRoute } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { CommunityPage } from "@/components/community-page";

// /community/rooms: every sector room and the busiest rooms of the last day.
export const Route = createFileRoute("/community_/rooms")({
  head: () => ({
    meta: [
      { title: "Rooms — Community — Omnivarus" },
      {
        name: "description",
        content:
          "Every Omnivarus sector room and the busiest rooms of the last 24 hours. Reading is open; sign in to post.",
      },
      { property: "og:title", content: previewText("Community rooms — Omnivarus") },
      {
        property: "og:description",
        content: previewText("A discussion on every repository and a room for every sector."),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <CommunityPage tab="rooms" />,
});

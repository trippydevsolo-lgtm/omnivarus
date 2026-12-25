import { createFileRoute } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { RoadmapPage } from "@/components/roadmap-page";

const DESCRIPTION =
  "Ideas Omnivarus may build with funding and a team. None has a date and none is promised; upvotes show which ones people want most.";

// /roadmap/ideas: things Omnivarus may build with funding and a team. Not promises.
export const Route = createFileRoute("/roadmap_/ideas")({
  head: () => ({
    meta: [
      { title: "Future ideas — Roadmap — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText("Omnivarus future ideas") },
      { property: "og:description", content: previewText(DESCRIPTION) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <RoadmapPage tab="ideas" />,
});

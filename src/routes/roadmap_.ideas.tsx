import { createFileRoute } from "@tanstack/react-router";

import { RoadmapPage } from "@/components/roadmap-page";

const DESCRIPTION =
  "Ideas Omnivarus may build with funding and a team. None has a date and none is promised; upvotes show which ones people want most.";

// /roadmap/ideas: things Omnivarus may build with funding and a team. Not promises.
export const Route = createFileRoute("/roadmap_/ideas")({
  head: () => ({
    meta: [
      { title: "Future ideas — Roadmap — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Omnivarus future ideas" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <RoadmapPage tab="ideas" />,
});

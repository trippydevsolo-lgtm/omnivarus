import { createFileRoute } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { RoadmapPage } from "@/components/roadmap-page";

const DESCRIPTION =
  "What Omnivarus is building, phase by phase, the ideas that need funding, and the features the community has asked for.";

// /roadmap: the main roadmap, phase by phase. Ideas and community requests have their own pages.
export const Route = createFileRoute("/roadmap")({
  head: () => ({
    meta: [
      { title: "Roadmap — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText("Omnivarus roadmap") },
      { property: "og:description", content: previewText(DESCRIPTION) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <RoadmapPage tab="main" />,
});

import { createFileRoute } from "@tanstack/react-router";

import { RoadmapPage } from "@/components/roadmap-page";

const DESCRIPTION =
  "Features the Omnivarus community has asked for. Signed-in visitors can suggest a feature and upvote others; being listed is not a promise.";

// /roadmap/requests: features the community asked for, with upvotes, and the suggestion form.
export const Route = createFileRoute("/roadmap_/requests")({
  head: () => ({
    meta: [
      { title: "Community requests — Roadmap — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Omnivarus community requests" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <RoadmapPage tab="requests" />,
});

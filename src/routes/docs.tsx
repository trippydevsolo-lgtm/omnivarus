import { createFileRoute } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { DocsPage } from "@/components/docs-page";

// /docs is the Docs' Start here page; each other topic has its own page at /docs/<topic>.
export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Methodology — how Omnivarus measures momentum" },
      {
        name: "description",
        content:
          "Data sources, snapshots, velocity and momentum formulas, signal labels and the limits of every Omnivarus metric.",
      },
      {
        property: "og:title",
        content: previewText("Methodology — how Omnivarus measures momentum"),
      },
      {
        property: "og:description",
        content: previewText("Formulas, windows and honest uncertainty behind the radar."),
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <DocsPage topic="start" />,
});

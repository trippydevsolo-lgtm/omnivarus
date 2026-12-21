import { createFileRoute } from "@tanstack/react-router";

import { ChangelogPage } from "@/components/changelog-page";

const DESCRIPTION =
  "What's new on Omnivarus, and every dated change to its rules, thresholds and data sources.";

// /changelog is What's new; the dated rule changes have their own page at /changelog/method.
export const Route = createFileRoute("/changelog")({
  head: () => ({
    meta: [
      { title: "Changelog — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Changelog — Omnivarus" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <ChangelogPage tab="new" />,
});

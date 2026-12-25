import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { ChangelogPage } from "@/components/changelog-page";
import { changelogSearch } from "@/lib/changelog-filter";

const DESCRIPTION =
  "What's new on Omnivarus, and every dated change to its rules, thresholds and data sources.";

// /changelog is What's new; the dated rule changes have their own page at /changelog/method.
export const Route = createFileRoute("/changelog")({
  validateSearch: changelogSearch,
  head: () => ({
    meta: [
      { title: "Changelog — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText("Changelog — Omnivarus") },
      { property: "og:description", content: previewText(DESCRIPTION) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  return (
    <ChangelogPage
      tab="new"
      search={search}
      onSearch={(next, replace) =>
        void navigate({ search: next, replace: !!replace, resetScroll: false })
      }
    />
  );
}

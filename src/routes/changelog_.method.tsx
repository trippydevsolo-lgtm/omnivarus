import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { previewText } from "@/lib/feeds";
import { ChangelogPage } from "@/components/changelog-page";
import { changelogSearch } from "@/lib/changelog-filter";

const DESCRIPTION =
  "Every dated change to how Omnivarus scores, labels and filters repos, and to its data sources.";

// /changelog/method: the dated changes to scoring rules, thresholds and data sources.
export const Route = createFileRoute("/changelog_/method")({
  validateSearch: changelogSearch,
  head: () => ({
    meta: [
      { title: "Method changes — Changelog — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText("Method changes — Omnivarus") },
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
      tab="method"
      search={search}
      onSearch={(next, replace) =>
        void navigate({ search: next, replace: !!replace, resetScroll: false })
      }
    />
  );
}

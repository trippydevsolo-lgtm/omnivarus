// /docs/<topic>: one Docs topic on its own page. Unknown topics are a normal 404.
import { previewText } from "@/lib/feeds";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { DocsPage } from "@/components/docs-page";
import { DOCS_TOPICS, type DocsTopic } from "@/lib/docs-topics";

const SUB = DOCS_TOPICS.filter((t) => t.slug !== "start");

export const Route = createFileRoute("/docs_/$topic")({
  loader: ({ params }) => {
    const t = SUB.find((x) => x.slug === params.topic);
    if (!t) throw notFound();
    return { slug: t.slug, title: t.title, text: t.text };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Docs — Omnivarus` },
          { name: "description", content: loaderData.text },
          { property: "og:title", content: previewText(`${loaderData.title} — Omnivarus Docs`) },
          { property: "og:description", content: previewText(loaderData.text) },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Docs — Omnivarus" }, { name: "robots", content: "noindex" }],
  }),
  component: Topic,
});

function Topic() {
  const { slug } = Route.useLoaderData();
  return <DocsPage topic={slug as DocsTopic} />;
}

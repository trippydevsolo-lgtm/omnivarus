import { describe, expect, it } from "vitest";

import { DOCS_SECTION_IDS } from "@/components/docs-page";
import { DOCS_TOPICS, docsHref, docsTo, docsTopicOf } from "@/lib/docs-topics";

describe("Docs topics", () => {
  it("puts every listed section id on exactly one topic", () => {
    const listed = DOCS_TOPICS.flatMap((t) => t.ids);
    expect(new Set(listed).size).toBe(listed.length);
    for (const id of listed) expect(DOCS_SECTION_IDS).toContain(id);
  });

  it("sends unlisted sections to More and keeps Start here on /docs", () => {
    expect(docsTopicOf("api")).toBe("more");
    expect(docsTopicOf("limitations")).toBe("start");
    expect(docsHref("limitations")).toBe("/docs#limitations");
    expect(docsHref("snapshots")).toBe("/docs/signals#snapshots");
    expect(docsHref("api")).toBe("/docs/more#api");
    expect(docsHref()).toBe("/docs");
  });

  it("builds router props for both kinds of page", () => {
    expect(docsTo("faq")).toEqual({ to: "/docs", hash: "faq" });
    expect(docsTo("malware-guard")).toEqual({
      to: "/docs/$topic",
      params: { topic: "safety" },
      hash: "malware-guard",
    });
  });
});

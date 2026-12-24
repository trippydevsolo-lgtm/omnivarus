import { describe, expect, it } from "vitest";

import { searchDocs } from "@/lib/docs-search";

const S = [
  { id: "a", title: "Momentum score", body: ["How momentum is worked out from measured growth."] },
  { id: "b", title: "Calls", body: ["A call is graded on day 7. Momentum is not used."] },
  {
    id: "c",
    title: "Quick answers",
    body: [],
    faq: [["Is it free?", "Yes, reading is free."]] as [string, string][],
  },
];

describe("searchDocs", () => {
  it("needs every word and ranks title hits first", () => {
    expect(searchDocs(S, "momentum").map((h) => h.id)).toEqual(["a", "b"]);
    expect(searchDocs(S, "momentum day").map((h) => h.id)).toEqual(["b"]);
  });
  it("searches FAQ answers and ignores empty queries", () => {
    expect(searchDocs(S, "free").map((h) => h.id)).toEqual(["c"]);
    expect(searchDocs(S, "  ")).toEqual([]);
  });
  it("cuts a snippet around the match", () => {
    const long = [
      { id: "x", title: "X", body: [`${"word ".repeat(60)}needle and more ${"tail ".repeat(60)}`] },
    ];
    const [h] = searchDocs(long, "needle");
    expect(h?.snippet.startsWith("…")).toBe(true);
    expect(h?.snippet).toContain("needle");
  });
});

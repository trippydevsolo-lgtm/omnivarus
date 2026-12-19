import { describe, expect, it } from "vitest";
import { dedupeTags } from "./tags";

describe("dedupeTags", () => {
  it("hides the language when it matches the sector", () => {
    expect(dedupeTags("Rust", "Rust", ["rust", "cli"])).toEqual({
      language: null,
      topics: ["cli"],
    });
  });
  it("keeps a different language and drops topics that repeat it", () => {
    expect(dedupeTags("DevTools", "TypeScript", ["typescript", "dev-tools", "cli"])).toEqual({
      language: "TypeScript",
      topics: ["cli"],
    });
  });
  it("drops duplicate topics and caps the count", () => {
    expect(dedupeTags(null, null, ["a", "A", "b", "c", "d", "e", "f", "g"], 6).topics).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
      "f",
    ]);
  });
});

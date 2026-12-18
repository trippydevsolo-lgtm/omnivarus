import { describe, expect, it } from "vitest";

import { parseRecent, pushRecent, RECENT_MAX } from "@/hooks/use-recent";

describe("recently viewed", () => {
  it("puts the newest first and drops duplicates by case", () => {
    expect(pushRecent(["a/one", "b/two"], "B/Two")).toEqual(["B/Two", "a/one"]);
  });
  it("keeps at most the limit", () => {
    let list: string[] = [];
    for (let i = 0; i < 15; i++) list = pushRecent(list, `o/r${i}`);
    expect(list).toHaveLength(RECENT_MAX);
    expect(list[0]).toBe("o/r14");
  });
  it("ignores anything that is not owner/name", () => {
    expect(pushRecent([], "<script>")).toEqual([]);
    expect(parseRecent('["a/one", 5, "bad", "../x"]')).toEqual(["a/one"]);
    expect(parseRecent("nope")).toEqual([]);
  });
});

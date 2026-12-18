import { describe, expect, it } from "vitest";

import { compareSearch, parseTray, toggleInTray, TRAY_MAX } from "@/hooks/use-compare-tray";

describe("compare tray", () => {
  it("adds, then removes on a second press (case-insensitive)", () => {
    const added = toggleInTray([], "a/one");
    expect(added).toEqual({ list: ["a/one"], result: "added" });
    expect(toggleInTray(added.list, "A/One")).toEqual({ list: [], result: "removed" });
  });
  it("never holds more than the limit", () => {
    const full = ["a/1", "a/2", "a/3", "a/4"];
    expect(full).toHaveLength(TRAY_MAX);
    expect(toggleInTray(full, "a/5")).toEqual({ list: full, result: "full" });
  });
  it("rejects anything that is not owner/name", () => {
    expect(toggleInTray([], "javascript:alert(1)").result).toBe("invalid");
    expect(parseTray('["a/one","a/one","bad",3,"b/two","c/3","d/4","e/5"]')).toEqual([
      "a/one",
      "b/two",
      "c/3",
      "d/4",
    ]);
  });
  it("maps the tray onto the compare page slots", () => {
    expect(compareSearch(["a/one", "b/two"])).toEqual({ a: "a/one", b: "b/two", c: "", d: "" });
  });
});

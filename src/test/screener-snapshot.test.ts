import { describe, expect, it } from "vitest";

import { SCREENER_DEFAULT_INPUT, screenerSnapshotKey } from "@/lib/radar.functions";

describe("screenerSnapshotKey", () => {
  it("saves the default first page under a stable key", () => {
    expect(screenerSnapshotKey(SCREENER_DEFAULT_INPUT)).toBe("screener:v1:momentum:desc:25");
  });
  it("saves re-sorted first pages", () => {
    expect(screenerSnapshotKey({ ...SCREENER_DEFAULT_INPUT, sort: "stars", asc: true })).toBe(
      "screener:v1:stars:asc:25",
    );
  });
  it("never saves searches, filters, later pages or unknown sorts", () => {
    for (const d of [
      { q: "rust" },
      { sector: "Security" },
      { lang: "Go" },
      { page: 2 },
      { flagged: true },
      { adult: true },
      { sort: "nope" },
    ])
      expect(screenerSnapshotKey({ ...SCREENER_DEFAULT_INPUT, ...d })).toBeNull();
  });
});

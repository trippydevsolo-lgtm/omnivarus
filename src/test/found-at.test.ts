import { describe, expect, it } from "vitest";

import { firstReading, sourceLabel } from "@/lib/found-at";

const now = Date.UTC(2026, 11, 23, 4);
describe("found at", () => {
  it("uses the oldest reading while it is surely the first", () => {
    expect(firstReading({ taken_at: "2026-12-14T10:13:00Z", stars: 120 }, now)).toEqual({
      stars: 120,
      at: "2026-12-14T10:13:00Z",
    });
  });
  it("shows nothing once readings that old may have been deleted", () => {
    expect(firstReading({ taken_at: "2026-11-20T10:00:00Z", stars: 5 }, now)).toBeNull();
    expect(firstReading(null, now)).toBeNull();
  });
  it("labels the source honestly", () => {
    expect(sourceLabel("discovery")).toBe("Daily discovery sweep");
    expect(sourceLabel("sector")).toBe("Sector sweep or a visitor's search");
    expect(sourceLabel("added")).toBe("Added by a signed-in member");
  });
});

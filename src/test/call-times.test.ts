import { describe, expect, it } from "vitest";

import { dayTime } from "@/components/call-receipt";
import { CALLED_PAGE_SORTS } from "@/lib/called-list";

describe("call times", () => {
  it("shows when a Call or grade was recorded, to the minute, in UTC", () => {
    expect(dayTime("2026-12-21T11:41:12.579851+00:00")).toBe("21 Dec 2026, 11:41 UTC");
    expect(dayTime("2026-12-28T00:05:00Z")).toBe("28 Dec 2026, 00:05 UTC");
  });

  it("keeps gain sorts on Results, not on the Already called log", () => {
    expect(CALLED_PAGE_SORTS).toEqual(["newest", "oldest", "due", "progress"]);
  });
});

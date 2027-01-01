import { describe, expect, it } from "vitest";
import type { CallRow } from "@/components/call-receipt";
import { exampleCall } from "@/lib/call-example";
import { EVIDENCE_HAS, EVIDENCE_PAGE_SIZE, EVIDENCE_SORTS } from "@/lib/evidence-list";

const call = (id: number, called: string, checked: string | null, s7: number | null) =>
  ({
    id,
    called_at: called,
    checked_7d_at: checked,
    stars_7d: s7,
    stars_at_call: 100,
  }) as unknown as CallRow;

describe("Calls lesson example", () => {
  it("picks the most recently graded Call and numbers it in call order", () => {
    const calls = [
      call(12, "2026-12-24T00:00:00Z", null, null),
      call(3, "2026-12-20T00:00:00Z", "2026-12-27T00:00:00Z", 150),
      call(7, "2026-12-22T00:00:00Z", "2026-12-29T00:00:00Z", 400),
    ];
    const ex = exampleCall(calls);
    expect(ex?.c.id).toBe(7);
    expect(ex?.n).toBe(2);
  });

  it("returns nothing before any Call is graded", () => {
    expect(exampleCall([call(1, "2026-12-20T00:00:00Z", null, null)])).toBeNull();
  });
});

describe("Early evidence list options", () => {
  it("keeps 20 to a page and the four sorts and two filters", () => {
    expect(EVIDENCE_PAGE_SIZE).toBe(20);
    expect([...EVIDENCE_SORTS]).toEqual(["newest", "hn", "notable", "early"]);
    expect([...EVIDENCE_HAS]).toEqual(["hn", "notable"]);
  });
});

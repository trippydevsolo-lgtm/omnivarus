import { describe, expect, it } from "vitest";
import { confirmGone, GONE_CHECKS_PER_RUN } from "@/lib/radar.server";

describe("confirmGone", () => {
  it("counts only 404 and 451 as gone", async () => {
    const status: Record<number, number> = { 1: 404, 2: 451, 3: 200, 4: 500, 5: 403 };
    expect(await confirmGone([1, 2, 3, 4, 5], async (id) => status[id] ?? 0)).toEqual([1, 2]);
  });

  it("keeps a repo when the lookup itself fails", async () => {
    const out = await confirmGone([7], async () => {
      throw new Error("network");
    });
    expect(out).toEqual([]);
  });

  it("checks at most GONE_CHECKS_PER_RUN repos per run", async () => {
    const seen: number[] = [];
    const ids = Array.from({ length: GONE_CHECKS_PER_RUN + 5 }, (_, i) => i + 1);
    await confirmGone(ids, async (id) => {
      seen.push(id);
      return 404;
    });
    expect(seen).toHaveLength(GONE_CHECKS_PER_RUN);
  });
});

import { describe, expect, it } from "vitest";

import { mapLimited, SEARCH_CONCURRENCY } from "@/lib/pq.server";
import { qdayProblem, QDAY_SLOW_MS } from "@/lib/qday.server";

describe("mapLimited", () => {
  it("keeps input order and never runs more than the limit at once", async () => {
    let live = 0;
    let peak = 0;
    const out = await mapLimited([5, 1, 4, 2, 3, 0, 6, 2, 1], SEARCH_CONCURRENCY, async (n) => {
      live += 1;
      peak = Math.max(peak, live);
      await new Promise((r) => setTimeout(r, n));
      live -= 1;
      return n * 10;
    });
    expect(out).toEqual([50, 10, 40, 20, 30, 0, 60, 20, 10]);
    expect(peak).toBeLessThanOrEqual(SEARCH_CONCURRENCY);
    expect(peak).toBeGreaterThan(1);
  });

  it("handles an empty list", async () => {
    expect(await mapLimited([], 3, async (n: number) => n)).toEqual([]);
  });
});

describe("qdayProblem", () => {
  it("stays quiet for a normal finished scan", () => {
    expect(qdayProblem("openssl/openssl", { status: "done" }, 2_000)).toBeNull();
    expect(qdayProblem("openssl/openssl", { status: "busy" }, 50)).toBeNull();
  });
  it("reports a kept earlier report with the failed count", () => {
    expect(qdayProblem("a/b", { status: "kept", failedSearches: 4 }, 3_000)).toContain(
      "4 of 9 code searches failed",
    );
  });
  it("reports not found, a fresh-but-due report and a slow scan", () => {
    expect(qdayProblem("a/b", { status: "not_found" }, 1)).toContain("not found");
    expect(qdayProblem("a/b", { status: "cached" }, 1)).toContain("still fresh");
    expect(qdayProblem("a/b", { status: "done" }, QDAY_SLOW_MS + 1)).toContain("took");
  });
});

describe("scan budget", () => {
  it("turns a request cut off by the budget into a failed answer", async () => {
    const { withinBudget } = await import("@/lib/pq.server");
    const cut = Promise.reject(new DOMException("The operation timed out.", "TimeoutError"));
    expect(await withinBudget(cut)).toBeNull();
    expect(await withinBudget(Promise.resolve({ total_count: 2 }))).toEqual({ total_count: 2 });
  });
  it("reports a scan that ran out of time and kept its earlier report", () => {
    expect(
      qdayProblem("a/b", { status: "kept", failedSearches: 0, timedOut: true }, 15_000),
    ).toContain("ran out of time");
  });
});

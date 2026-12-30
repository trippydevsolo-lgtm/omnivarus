import { describe, expect, it } from "vitest";

import { builderCalls, type BuilderCallInput } from "./builder-calls";
import { hitRate } from "./builders";

const base: Omit<BuilderCallInput, "id" | "repo_id" | "full_name" | "called_at"> = {
  stars_at_call: 1000,
  stars_7d: null,
  checked_7d_at: null,
  stars_30d: null,
  checked_30d_at: null,
};
const order = [
  { id: 1, called_at: "2026-12-21T11:41:00Z" },
  { id: 5, called_at: "2026-12-24T00:25:06Z" },
  { id: 4, called_at: "2026-12-24T00:25:06Z" },
  { id: 11, called_at: "2026-12-29T05:23:00Z" },
];

describe("builderCalls", () => {
  it("numbers Calls like /calls/<n>: by time, then id", () => {
    const mine = [
      { ...base, id: 5, repo_id: 50, full_name: "a/blood", called_at: "2026-12-24T00:25:06Z" },
      { ...base, id: 11, repo_id: 51, full_name: "a/next", called_at: "2026-12-29T05:23:00Z" },
    ];
    const out = builderCalls(order, mine, new Map());
    expect(out.map((c) => c.n)).toEqual([4, 3]);
  });

  it("shows the grade once in, else whether today's stars are above the +10% target", () => {
    const mine = [
      {
        ...base,
        id: 1,
        repo_id: 10,
        full_name: "a/x",
        called_at: "2026-12-21T11:41:00Z",
        stars_7d: 1200,
        checked_7d_at: "2026-12-28T11:41:00Z",
      },
      { ...base, id: 11, repo_id: 11, full_name: "a/y", called_at: "2026-12-29T05:23:00Z" },
    ];
    const [y, x] = builderCalls(order, mine, new Map([[11, 1150]]));
    expect(x).toMatchObject({ grade: "hit", latest: 7, aboveTarget: null });
    expect(x!.nextDue).toBe(new Date("2026-12-21T11:41:00Z").getTime() + 30 * 86_400_000);
    expect(y).toMatchObject({ grade: null, latest: null, aboveTarget: true });
  });

  it("counts a repo gone at its mark as a miss, like Results", () => {
    const mine = [
      {
        ...base,
        id: 1,
        repo_id: 10,
        full_name: "a/x",
        called_at: "2026-12-21T11:41:00Z",
        checked_7d_at: "2026-12-28T11:41:00Z",
      },
    ];
    expect(builderCalls(order, mine, new Map())[0]).toMatchObject({ grade: "miss" });
    expect(hitRate([{ s: 1000, s7: null, s30: null, c7: "2026-12-28T11:41:00Z" }])).toMatchObject({
      resolved: 1,
      hits: 0,
    });
  });

  it("has no reading and no tag when today's stars are unknown", () => {
    const mine = [
      { ...base, id: 11, repo_id: 11, full_name: "a/y", called_at: "2026-12-29T05:23:00Z" },
    ];
    expect(builderCalls(order, mine, new Map())[0]!.aboveTarget).toBeNull();
  });
});

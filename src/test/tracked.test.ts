import { describe, expect, it, vi } from "vitest";

import { createTrackedGuard, NotTrackedError } from "@/lib/tracked";

describe("evidence panels read tracked repos only", () => {
  it("never starts an outside lookup for a repo that is not tracked", async () => {
    const read = vi.fn(async () => "evidence");
    const guard = createTrackedGuard(async () => null);
    await expect(guard("someone", "anything", read)).rejects.toBeInstanceOf(NotTrackedError);
    expect(read).not.toHaveBeenCalled();
  });

  it("refuses odd names without asking the database", async () => {
    const find = vi.fn(async () => ({ owner: "a", name: "b" }));
    const guard = createTrackedGuard(find);
    await expect(guard("a/../b", "x", async () => 1)).rejects.toBeInstanceOf(NotTrackedError);
    expect(find).not.toHaveBeenCalled();
  });

  it("reads with the stored name, not the name the visitor typed", async () => {
    const read = vi.fn(async (o: string, n: string) => `${o}/${n}`);
    const guard = createTrackedGuard(async () => ({ owner: "facebook", name: "react" }));
    expect(await guard("FACEBOOK", "React", read)).toBe("facebook/react");
  });

  it("remembers a tracked repo for a while, and never remembers a miss", async () => {
    let t = 0;
    let tracked = false;
    const find = vi.fn(async () => (tracked ? { owner: "a", name: "b" } : null));
    const guard = createTrackedGuard(find, { ttlMs: 100, now: () => t });
    await expect(guard("a", "b", async () => 1)).rejects.toBeInstanceOf(NotTrackedError);
    tracked = true;
    await guard("a", "b", async () => 1);
    await guard("A", "B", async () => 1);
    expect(find).toHaveBeenCalledTimes(2);
    t = 101;
    await guard("a", "b", async () => 1);
    expect(find).toHaveBeenCalledTimes(3);
  });
});

import { describe, expect, it, vi } from "vitest";

import { createMemoCache } from "@/lib/memo-cache";

describe("memo cache", () => {
  it("serves a fresh answer from memory and reloads after it expires", async () => {
    let t = 0;
    const c = createMemoCache({ ttlMs: 100, max: 10, now: () => t });
    const load = vi.fn(async () => t);
    expect(await c.get("a", load)).toBe(0);
    t = 50;
    expect(await c.get("a", load)).toBe(0);
    expect(load).toHaveBeenCalledTimes(1);
    t = 150;
    expect(await c.get("a", load)).toBe(150);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one read between requests that arrive together", async () => {
    const c = createMemoCache({ ttlMs: 100, max: 10 });
    let resolve!: (v: number) => void;
    const load = vi.fn(() => new Promise<number>((r) => (resolve = r)));
    const a = c.get("k", load);
    const b = c.get("k", load);
    resolve(7);
    expect(await Promise.all([a, b])).toEqual([7, 7]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("never keeps an error", async () => {
    const c = createMemoCache({ ttlMs: 100, max: 10 });
    await expect(c.get("e", async () => Promise.reject(new Error("down")))).rejects.toThrow("down");
    expect(await c.get("e", async () => 1)).toBe(1);
  });

  it("drops the oldest answers past its size limit", async () => {
    const c = createMemoCache({ ttlMs: 1000, max: 2 });
    await c.get("1", async () => 1);
    await c.get("2", async () => 2);
    await c.get("3", async () => 3);
    expect(c.size()).toBe(2);
    const load = vi.fn(async () => 9);
    expect(await c.get("1", load)).toBe(9);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("honours a shorter time per call", async () => {
    let t = 0;
    const c = createMemoCache({ ttlMs: 1000, max: 10, now: () => t });
    const load = vi.fn(async () => t);
    await c.get("c", load, 10);
    t = 20;
    expect(await c.get("c", load, 10)).toBe(20);
  });
});

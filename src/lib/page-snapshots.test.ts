import { describe, expect, it, vi } from "vitest";

import { ageMs, snapshotGet } from "./page-snapshots.server";

vi.mock("./radar.server", () => ({ publicDb: () => ({}) }));

function memoryIo(start: Record<string, { value: unknown; built_at: string }> = {}) {
  const m = new Map(Object.entries(start));
  return {
    m,
    read: vi.fn(async (k: string) => m.get(k) ?? null),
    write: vi.fn(async (k: string, value: unknown) => {
      m.set(k, { value, built_at: new Date().toISOString() });
    }),
  };
}

describe("snapshotGet", () => {
  it("builds once, saves, and serves the saved answer after", async () => {
    const io = memoryIo();
    const load = vi.fn(async () => ({ n: 1 }));
    expect(await snapshotGet("k", 60_000, load, io)).toEqual({ n: 1 });
    expect(await snapshotGet("k", 60_000, load, io)).toEqual({ n: 1 });
    expect(load).toHaveBeenCalledTimes(1);
    expect(io.write).toHaveBeenCalledTimes(1);
  });

  it("rebuilds a row older than its limit", async () => {
    const old = new Date(Date.now() - 120_000).toISOString();
    const io = memoryIo({ k: { value: { n: 0 }, built_at: old } });
    expect(await snapshotGet("k", 60_000, async () => ({ n: 2 }), io)).toEqual({ n: 2 });
    expect(io.m.get("k")?.value).toEqual({ n: 2 });
  });

  it("builds live when the table can't be read or written", async () => {
    const io = {
      read: vi.fn(async () => Promise.reject(new Error("no table"))),
      write: vi.fn(async () => Promise.reject(new Error("no table"))),
    };
    expect(await snapshotGet("k", 60_000, async () => 7, io)).toBe(7);
  });

  it("never saves a failed build", async () => {
    const io = memoryIo();
    await expect(
      snapshotGet("k", 60_000, async () => Promise.reject(new Error("x")), io),
    ).rejects.toThrow("x");
    expect(io.write).not.toHaveBeenCalled();
  });
});

describe("ageMs", () => {
  it("treats a missing or broken time as too old", () => {
    expect(ageMs(null)).toBe(Infinity);
    expect(ageMs("nope")).toBe(Infinity);
    expect(ageMs(new Date(1000).toISOString(), 3000)).toBe(2000);
  });
});

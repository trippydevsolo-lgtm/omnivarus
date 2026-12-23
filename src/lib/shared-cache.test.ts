import { describe, expect, it, vi } from "vitest";

import { sharedGet } from "./shared-cache";

function memoryStore() {
  const m = new Map<string, string>();
  return {
    m,
    match: vi.fn(async (r: Request) => {
      const v = m.get(r.url);
      return v === undefined ? undefined : new Response(v);
    }),
    put: vi.fn(async (r: Request, res: Response) => {
      m.set(r.url, await res.text());
    }),
  };
}

describe("sharedGet", () => {
  it("runs the read once and serves the kept answer after", async () => {
    const store = memoryStore();
    const load = vi.fn(async () => ({ n: 1 }));
    expect(await sharedGet("k", 60_000, load, store)).toEqual({ n: 1 });
    expect(await sharedGet("k", 60_000, load, store)).toEqual({ n: 1 });
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.put.mock.calls[0]![1].headers.get("cache-control")).toBe("public, max-age=60");
  });

  it("falls back to the read when there is no shared cache or it fails", async () => {
    const load = vi.fn(async () => 7);
    expect(await sharedGet("k", 1000, load, null)).toBe(7);
    const broken = {
      match: async () => {
        throw new Error("down");
      },
      put: async () => {
        throw new Error("down");
      },
    };
    expect(await sharedGet("k", 1000, load, broken)).toBe(7);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("never keeps a failed read", async () => {
    const store = memoryStore();
    await expect(
      sharedGet("bad", 1000, async () => Promise.reject(new Error("x")), store),
    ).rejects.toThrow("x");
    expect(store.m.size).toBe(0);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() =>
  vi.fn(async () => ({ data: null, error: { message: "sparks unavailable" } })),
);

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ rpc }),
}));

const { withSparks } = await import("@/lib/radar.server");

afterEach(() => {
  rpc.mockClear();
});

describe("withSparks", () => {
  it("keeps list rows and empty trend lines when repo_sparks fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const rows = await withSparks([
      {
        id: 1,
        stars: 12,
        v1h: 0,
        v24h: 0,
        v7d: 0,
        momentum: 0,
        v1h_measured: true,
        v24h_measured: true,
        v7d_measured: true,
      },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(1);
    expect(rows[0]?.spark).toEqual([]);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

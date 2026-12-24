import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/radar.server", () => ({
  LIST_COLS: "",
  publicDb: () => ({}),
  withSparks: async (r: unknown) => r,
}));

import { MOVER_SORTS } from "@/lib/movers";
import { moversSnapshotKey } from "@/lib/movers.server";

describe("saved Movers pages", () => {
  it("has one key per order, all different", () => {
    const keys = MOVER_SORTS.flatMap((s) => [
      moversSnapshotKey(s, false),
      moversSnapshotKey(s, true),
    ]);
    expect(new Set(keys).size).toBe(MOVER_SORTS.length * 2);
    expect(moversSnapshotKey("gain", false)).toBe("movers:v1:gain:desc");
  });
});

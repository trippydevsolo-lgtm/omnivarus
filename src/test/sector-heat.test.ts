import { describe, expect, it } from "vitest";

import { isOwnRepo, sectorHeat, unsortedCount, type HeatInput } from "@/lib/sector-heat";
import { pqcEvidence } from "@/lib/evidence";

const row = (
  sector: string | null,
  name: string,
  momentum: number,
  gain = 1,
  owner = "a",
): HeatInput => ({
  sector,
  owner,
  name,
  momentum,
  gain_24h: gain,
  v24h_measured: true,
});

describe("sectorHeat", () => {
  it("ranks by median, so one breakout cannot carry a sector", () => {
    const rows = [
      row("AI", "huge", 500),
      row("AI", "a1", 0.1),
      row("AI", "a2", 0.2),
      row("Rust", "r1", 2),
      row("Rust", "r2", 3),
      row("Rust", "r3", 4),
    ];
    const heat = sectorHeat(rows, ["AI", "Rust"]);
    expect(heat.map((h) => h.sector)).toEqual(["Rust", "AI"]);
    expect(heat[0]?.median).toBe(3);
    expect(heat[1]?.loudest?.name).toBe("huge");
  });

  it("leaves out Uncatalogued and unknown sectors", () => {
    const heat = sectorHeat(
      [row(null, "x", 9), row("Uncatalogued", "y", 9), row("Go", "g", 1)],
      ["Go"],
    );
    expect(heat.map((h) => h.sector)).toEqual(["Go"]);
  });

  it("counts rising only among measured readings", () => {
    const rows = [
      row("Go", "a", 1, 5),
      row("Go", "b", 1, 0),
      { ...row("Go", "c", 1, 9), v24h_measured: false },
    ];
    const [go] = sectorHeat(rows, ["Go"]);
    expect(go).toMatchObject({ count: 3, measured: 2, rising: 1 });
  });

  it("never puts Omnivarus's own repo forward as loudest", () => {
    const rows = [
      row("DevTools", "omnivarus", 99, 1, "trippydevsolo-lgtm"),
      row("DevTools", "other", 5),
    ];
    const [dev] = sectorHeat(rows, ["DevTools"]);
    expect(dev?.loudest?.name).toBe("other");
    expect(dev?.count).toBe(2);
    expect(isOwnRepo("TrippyDevSolo-LGTM", "Omnivarus")).toBe(true);
  });
});

describe("known post-quantum libraries", () => {
  it("count as Implemented without a post-quantum dependency", () => {
    const e = pqcEvidence({ repo: "open-quantum-safe/liboqs", pqc: [], crypto: [] });
    expect(e).toMatchObject({ level: "implemented", knownLibrary: true });
  });
  it("leaves other libraries at their own evidence", () => {
    const e = pqcEvidence({ repo: "someone/own-mlkem", pqc: [{ hits: 3 }], crypto: [] });
    expect(e).toMatchObject({ level: "mentioned", knownLibrary: false });
  });
});

describe("unsortedCount", () => {
  it("counts Uncatalogued, empty and unknown sectors, not named ones", () => {
    const rows = [
      row("AI", "a", 1),
      row("Uncatalogued", "u", 1),
      row(null, "n", 1),
      row("Old sector", "o", 1),
    ];
    expect(unsortedCount(rows, ["AI", "Rust"])).toBe(3);
    expect(sectorHeat(rows, ["AI", "Rust"]).reduce((n, s) => n + s.count, 0)).toBe(1);
  });
});

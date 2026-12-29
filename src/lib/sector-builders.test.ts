import { describe, expect, it } from "vitest";
import { sectorBuilders, type BuilderRow } from "./sector-builders";

const row = (sector: string, owner: string, stars = 10, topics: string[] = []): BuilderRow => ({
  sector,
  owner,
  stars,
  topics,
});

const SECTORS = ["A", "B", "C", "D"];

describe("sectorBuilders", () => {
  it("reads spread out when no builder has many repos", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row("A", `o${i}`));
    const b = sectorBuilders("A", rows, SECTORS);
    expect(b.builders).toBe(20);
    expect(b.oneRepo).toBe(20);
    expect(b.verdict).toBe("spread");
    expect(b.top).toEqual([]);
  });

  it("reads led when five builders hold 40% or more, owners matched without case", () => {
    const rows = [
      ...Array.from({ length: 4 }, () => row("A", "Big")),
      ...Array.from({ length: 2 }, () => row("A", "big")),
      ...Array.from({ length: 9 }, (_, i) => row("A", `o${i}`)),
    ];
    const b = sectorBuilders("A", rows, SECTORS);
    expect(b.builders).toBe(10);
    expect(b.top[0]).toMatchObject({ owner: "Big", repos: 6 });
    expect(b.verdict).toBe("led");
  });

  it("gives no verdict under ten repos", () => {
    const b = sectorBuilders("A", [row("A", "x"), row("A", "y")], SECTORS);
    expect(b.verdict).toBe("insufficient");
  });

  it("names the builder with the biggest star share", () => {
    const rows = [row("A", "x", 900), row("A", "y", 100)];
    const b = sectorBuilders("A", rows, SECTORS);
    expect(b.topStarOwner).toBe("x");
    expect(b.topStarShare).toBeCloseTo(0.9);
  });

  it("counts builders who also build in another live sector", () => {
    const rows = [row("A", "x"), row("A", "y"), row("B", "X"), row("Uncatalogued", "y")];
    const b = sectorBuilders("A", rows, SECTORS);
    expect(b.alsoElsewhere).toBe(1);
  });

  it("finds neighbours by shared topics, not by size", () => {
    const rows = [
      row("A", "a1", 1, ["vpn", "wireguard"]),
      row("A", "a2", 1, ["vpn", "wireguard"]),
      row("B", "b1", 1, ["vpn", "wireguard"]),
      row("B", "b2", 1, ["vpn", "wireguard"]),
      ...Array.from({ length: 30 }, (_, i) => row("C", `c${i}`, 1, ["docker", "vpn"])),
      row("D", "d1", 1, ["rust"]),
      row("D", "d2", 1, ["rust"]),
    ];
    const b = sectorBuilders("A", rows, SECTORS);
    expect(b.neighbours[0]?.sector).toBe("B");
    expect(b.neighbours[0]?.close).toBe(true);
    expect(b.neighbours[0]?.topics).toContain("wireguard");
    expect(b.neighbours.find((n) => n.sector === "D")).toBeUndefined();
  });

  it("ignores topics on only one repo and shows no neighbours without shared topics", () => {
    const rows = [row("A", "a1", 1, ["solo"]), row("B", "b1", 1, ["solo"])];
    expect(sectorBuilders("A", rows, SECTORS).neighbours).toEqual([]);
  });

  it("counts shared builders on a neighbour", () => {
    const rows = [
      row("A", "x", 1, ["k8s"]),
      row("A", "y", 1, ["k8s"]),
      row("B", "x", 1, ["k8s"]),
      row("B", "z", 1, ["k8s"]),
    ];
    const n = sectorBuilders("A", rows, SECTORS).neighbours[0];
    expect(n?.sector).toBe("B");
    expect(n?.sharedBuilders).toBe(1);
  });
});

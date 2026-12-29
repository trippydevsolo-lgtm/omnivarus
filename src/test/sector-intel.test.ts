import { describe, expect, it } from "vitest";

import {
  filterIntel,
  intelCsv,
  MIN_MEASURED,
  pct,
  rankOf,
  sectorIntel,
  sortIntel,
  type IntelInput,
} from "@/lib/sector-intel";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

function repo(p: Partial<IntelInput> & { sector: string; name: string }): IntelInput {
  return {
    owner: "o",
    stars: 100,
    momentum: 10,
    v1h: 0,
    v24h: 0,
    v7d: 0,
    v1h_measured: true,
    v24h_measured: true,
    v7d_measured: true,
    gain_24h: 0,
    repo_created_at: day(400),
    ...p,
  };
}

describe("sectorIntel", () => {
  it("counts signals with the same rules as repo badges", () => {
    const [s] = sectorIntel(
      [
        repo({ sector: "Rust", name: "a", v24h: -1 }), // Cooling: measured 24h went down
        repo({ sector: "Rust", name: "b", v1h: 10, v24h: 30, v7d: 60, momentum: 40 }), // Breakout
        repo({ sector: "Rust", name: "c", momentum: 6 }), // Climbing
        repo({ sector: "Rust", name: "d", momentum: 1 }), // Steady
      ],
      ["Rust"],
      NOW,
    );
    expect(s?.signals).toEqual({ BREAKOUT: 1, CLIMBING: 1, STEADY: 1, COOLING: 1 });
  });

  it("shows no median growth from fewer than MIN_MEASURED readings, and says why", () => {
    const rows = Array.from({ length: MIN_MEASURED - 1 }, (_, i) =>
      repo({ sector: "Go", name: `m${i}`, v24h: 5 }),
    ).concat([repo({ sector: "Go", name: "x", v24h_measured: false, v24h: 99 })]);
    const [s] = sectorIntel(rows, ["Go"], NOW);
    expect(s?.windows["24h"]).toEqual({
      measured: MIN_MEASURED - 1,
      median: null,
      state: "insufficient",
    });
    const [u] = sectorIntel([repo({ sector: "Go", name: "x", v1h_measured: false })], ["Go"], NOW);
    expect(u?.windows["1h"].state).toBe("unavailable");
  });

  it("never counts an estimated window as measured growth", () => {
    const rows = [1, 2, 3].map((v) => repo({ sector: "Go", name: `m${v}`, v24h: v }));
    rows.push(repo({ sector: "Go", name: "est", v24h: 500, v24h_measured: false, gain_24h: 900 }));
    const [s] = sectorIntel(rows, ["Go"], NOW);
    expect(s?.windows["24h"].median).toBe(2);
    expect(s?.gained24h).toBe(0);
  });

  it("marks median momentum estimated when most repos lack measured windows", () => {
    const rows = [
      repo({ sector: "Go", name: "a" }),
      repo({ sector: "Go", name: "b", v7d_measured: false }),
      repo({ sector: "Go", name: "c", v1h_measured: false }),
    ];
    expect(sectorIntel(rows, ["Go"], NOW)[0]?.medianState).toBe("estimated");
    expect(sectorIntel(rows.slice(0, 1), ["Go"], NOW)[0]?.medianState).toBe("measured");
  });

  it("counts launches by GitHub creation date and skips unknown sectors", () => {
    const [s, ...rest] = sectorIntel(
      [
        repo({ sector: "Go", name: "new", repo_created_at: day(2) }),
        repo({ sector: "Go", name: "month", repo_created_at: day(20) }),
        repo({ sector: "Go", name: "old", repo_created_at: day(90) }),
        repo({ sector: "Go", name: "none", repo_created_at: null }),
        repo({ sector: "Uncatalogued", name: "u" }),
      ],
      ["Go", "Rust"],
      NOW,
    );
    expect(s?.launches7d).toBe(1);
    expect(s?.launches30d).toBe(2);
    expect(rest).toEqual([]);
  });

  it("leaves Omnivarus's own repo out of the loudest list", () => {
    const [s] = sectorIntel(
      [
        repo({ sector: "Go", owner: "trippydevsolo-lgtm", name: "omnivarus", momentum: 99 }),
        repo({ sector: "Go", name: "b", momentum: 5 }),
      ],
      ["Go"],
      NOW,
    );
    expect(s?.top.map((r) => r.name)).toEqual(["b"]);
  });
});

describe("table rules", () => {
  const data = sectorIntel(
    [
      ...[1, 2, 3].map((v) => repo({ sector: "Go", name: `g${v}`, v24h: v, momentum: 20 })),
      repo({ sector: "Rust", name: "r", momentum: 30, v24h_measured: false }),
      repo({ sector: "AI", name: "a", momentum: 1, repo_created_at: day(3) }),
    ],
    ["Go", "Rust", "AI"],
    NOW,
  );

  it("sorts readings that are missing last, whichever way the column runs", () => {
    expect(sortIntel(data, "move", false).at(-1)?.sector).not.toBe("Go");
    expect(sortIntel(data, "move", false)[0]?.sector).toBe("Go");
    expect(sortIntel(data, "move", true)[0]?.sector).toBe("Go");
    expect(sortIntel(data, "name", false).map((s) => s.sector)).toEqual(["AI", "Go", "Rust"]);
  });

  it("filters by name and by what a sector has", () => {
    expect(filterIntel(data, "ru", undefined).map((s) => s.sector)).toEqual(["Rust"]);
    expect(filterIntel(data, "", "launches").map((s) => s.sector)).toEqual(["AI"]);
    expect(filterIntel(data, "", "measured").map((s) => s.sector)).toEqual(["Go"]);
  });

  it("ranks by median momentum whatever the table's sort", () => {
    expect(rankOf(data).get("Rust")).toBe(1);
  });

  it("writes a CSV whose figures carry their data state", () => {
    const csv = intelCsv(sortIntel(data, "name", false), "2026-12-29T12:00:00.000Z");
    const [head, ai, , rust] = csv.trim().split("\n");
    expect(head?.split(",")).toContain("growth_24h_state");
    expect(ai?.startsWith("AI,1,")).toBe(true);
    expect(rust).toContain("unavailable");
    expect(rust?.split(",")[13]).toBe(""); // stars gained: no measured 24h, left blank, not 0
  });

  it("formats growth with its sign", () => {
    expect(pct(1.26)).toBe("+1.3%");
    expect(pct(-0.4)).toBe("-0.4%");
    expect(pct(0.01)).toBe("0.0%");
  });
});

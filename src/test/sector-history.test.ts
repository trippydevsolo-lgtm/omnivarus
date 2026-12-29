import { describe, expect, it } from "vitest";

import {
  addDays,
  dayRows,
  defaultSectors,
  firstCloseDay,
  historyDays,
  historyValue,
  isCloseOf,
  nextDayToRecord,
  series,
  type SectorDayRow,
} from "@/lib/sector-history";

const at = (iso: string) => Date.parse(iso);

describe("nextDayToRecord", () => {
  const none = new Set<string>();
  const upTo = (last: string) => {
    const set = new Set<string>();
    for (let d = "2026-12-15"; d <= last; d = addDays(d, 1)) set.add(d);
    return set;
  };
  it("starts the day after the first stored reading, which has no day before it", () => {
    expect(nextDayToRecord(none, "2026-12-14", at("2026-12-29T17:00:00Z"))).toBe("2026-12-15");
  });
  it("goes on from the oldest missing day", () => {
    expect(nextDayToRecord(upTo("2026-12-20"), "2026-12-14", at("2026-12-29T17:00:00Z"))).toBe(
      "2026-12-21",
    );
  });
  it("fills a gap left by a failed day", () => {
    const set = upTo("2026-12-25");
    set.delete("2026-12-18");
    expect(nextDayToRecord(set, "2026-12-14", at("2026-12-29T17:00:00Z"))).toBe("2026-12-18");
  });
  it("records yesterday first while it can still keep its close", () => {
    expect(nextDayToRecord(upTo("2026-12-20"), "2026-12-14", at("2026-12-30T00:10:00Z"))).toBe(
      "2026-12-29",
    );
    expect(nextDayToRecord(upTo("2026-12-20"), "2026-12-14", at("2026-12-30T07:00:00Z"))).toBe(
      "2026-12-21",
    );
  });
  it("never records a day that hasn't ended in UTC", () => {
    expect(
      nextDayToRecord(upTo("2026-12-28"), "2026-12-14", at("2026-12-29T23:59:00Z")),
    ).toBeNull();
    expect(nextDayToRecord(upTo("2026-12-28"), "2026-12-14", at("2026-12-30T00:01:00Z"))).toBe(
      "2026-12-29",
    );
  });
  it("records nothing before any reading exists, or on the first reading's own day", () => {
    expect(nextDayToRecord(none, null, at("2026-12-29T17:00:00Z"))).toBeNull();
    expect(nextDayToRecord(none, "2026-12-29", at("2026-12-30T00:10:00Z"))).toBeNull();
  });
  it("never looks further back than 30 days, so old days aren't redone", () => {
    expect(nextDayToRecord(none, "2026-10-01", at("2026-12-29T17:00:00Z"))).toBe("2026-11-29");
  });
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("isCloseOf", () => {
  it("counts a catalogue read up to six hours after the day ended as its close", () => {
    expect(isCloseOf("2026-12-29", at("2026-12-30T00:10:00Z"))).toBe(true);
    expect(isCloseOf("2026-12-29", at("2026-12-30T05:59:00Z"))).toBe(true);
  });
  it("never counts a later read, or one before the day ended", () => {
    expect(isCloseOf("2026-12-28", at("2026-12-29T17:00:00Z"))).toBe(false);
    expect(isCloseOf("2026-12-29", at("2026-12-29T23:00:00Z"))).toBe(false);
  });
});

const members = [
  { id: 1, sector: "Rust" },
  { id: 2, sector: "Rust" },
  { id: 3, sector: "Rust" },
  { id: 4, sector: "Rust" },
  { id: 5, sector: "GameDev" },
  { id: 6, sector: "Not a sector" },
];

describe("dayRows", () => {
  const prev = new Map([
    [1, 100],
    [2, 200],
    [3, 50],
    [5, 10],
  ]);
  const close = new Map([
    [1, 110],
    [2, 190],
    [3, 60],
    [4, 999],
    [5, 12],
  ]);
  const rows = dayRows("2026-12-20", ["Rust", "GameDev"], members, prev, close, null);
  it("measures stars from the day's last reading against the day before", () => {
    const rust = rows.find((r) => r.sector === "Rust")!;
    expect(rust.repos).toBe(4);
    // Repo 4 has no reading the day before, so it isn't measured.
    expect(rust.stars_measured).toBe(3);
    // Lost stars don't cancel gains: 10 + 0 + 10.
    expect(rust.stars_gained).toBe(20);
    // +10%, −5%, +20%: the middle one.
    expect(rust.median_growth).toBe(10);
  });
  it("shows no median from fewer than three measured repos", () => {
    const game = rows.find((r) => r.sector === "GameDev")!;
    expect(game.stars_measured).toBe(1);
    expect(game.median_growth).toBeNull();
  });
  it("leaves momentum and signals empty on a day not read at its close", () => {
    for (const r of rows) {
      expect(r.source).toBe("backfill");
      expect(r.median_momentum).toBeNull();
      expect(r.breakout).toBeNull();
    }
  });
  it("skips names that aren't sectors", () => {
    expect(rows.map((r) => r.sector)).toEqual(["Rust", "GameDev"]);
  });
  it("fills momentum and signals from the close reading when it has one", () => {
    const withSignals = dayRows("2026-12-29", ["Rust"], members, prev, close, [
      { sector: "Rust", median: 42, signals: { BREAKOUT: 1, CLIMBING: 2, STEADY: 1, COOLING: 0 } },
    ]);
    expect(withSignals[0]).toMatchObject({
      source: "daily",
      median_momentum: 42,
      breakout: 1,
      climbing: 2,
      steady: 1,
      cooling: 0,
    });
  });
});

const row = (day: string, sector: string, o: Partial<SectorDayRow> = {}): SectorDayRow => ({
  day,
  sector,
  repos: 10,
  stars_measured: 5,
  stars_gained: 100,
  median_growth: 1,
  median_momentum: null,
  breakout: null,
  climbing: null,
  steady: null,
  cooling: null,
  source: "backfill",
  ...o,
});

describe("chart helpers", () => {
  const rows = [
    row("2026-12-15", "Rust", { stars_gained: 50 }),
    row("2026-12-17", "Rust", { stars_gained: 500 }),
    row("2026-12-17", "GameDev", { stars_gained: 900 }),
    row("2026-12-18", "Rust", {
      source: "daily",
      median_momentum: 40,
      breakout: 1,
      climbing: 3,
    }),
  ];
  it("lists every day between the first and last, so a missing day is a gap", () => {
    expect(historyDays(rows)).toEqual(["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
    const s = series(rows, "Rust", "gained", historyDays(rows));
    expect(s.map((p) => p.value)).toEqual([50, null, 500, 100]);
  });
  it("never shows stars gained for a day with nothing measured", () => {
    expect(historyValue(row("2026-12-15", "Rust", { stars_measured: 0 }), "gained")).toBeNull();
  });
  it("has momentum and the rising share only on days read at their close", () => {
    expect(historyValue(rows[0]!, "momentum")).toBeNull();
    expect(historyValue(rows[3]!, "momentum")).toBe(40);
    expect(historyValue(rows[3]!, "rising")).toBe(40);
    expect(firstCloseDay(rows)).toBe("2026-12-18");
    expect(firstCloseDay(rows.slice(0, 3))).toBeNull();
  });
  it("picks the sectors that gained the most over the last 7 days", () => {
    expect(defaultSectors(rows, 1)).toEqual(["GameDev"]);
    expect(defaultSectors(rows, 4)).toEqual(["GameDev", "Rust"]);
  });
});

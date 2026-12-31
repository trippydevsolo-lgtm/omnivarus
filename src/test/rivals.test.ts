import { describe, expect, it } from "vitest";

import { matchTopics, pickRivals } from "@/lib/rivals";

const r = (id: number, sector: string | null, topics: string[], spd: number) => ({
  id,
  sector,
  topics,
  stars_per_day: spd,
});
const me = { id: 1, sector: "DevTools", topics: ["compiler", "cli", "rust", "awesome"] };

describe("pickRivals", () => {
  it("ranks shared topics above raw speed", () => {
    const out = pickRivals(me, [
      r(2, "DevTools", [], 900),
      r(3, "DevTools", ["compiler", "rust"], 10),
    ]);
    expect(out.map((x) => x.id)).toEqual([3, 2]);
    expect(out[0]!.shared_topics).toEqual(["compiler", "rust"]);
  });
  it("needs two shared topics from another sector", () => {
    const out = pickRivals(me, [r(2, "Web", ["rust"], 500), r(3, "Web", ["rust", "cli"], 5)]);
    expect(out.map((x) => x.id)).toEqual([3]);
  });
  it("never counts empty topics such as awesome or hacktoberfest", () => {
    const out = pickRivals({ ...me, topics: ["awesome", "hacktoberfest2024", "rust"] }, [
      r(2, "Web", ["awesome", "hacktoberfest2024", "rust"], 50),
    ]);
    expect(out).toEqual([]);
  });
  it("breaks ties by same sector, then stars per day", () => {
    const out = pickRivals(me, [
      r(2, "Web", ["cli", "rust"], 900),
      r(3, "DevTools", ["cli", "rust"], 1),
      r(4, "DevTools", ["cli", "rust"], 5),
    ]);
    expect(out.map((x) => x.id)).toEqual([4, 3, 2]);
  });
  it("skips itself and duplicates from the two pools, and keeps the limit", () => {
    const pool = [
      r(1, "DevTools", ["cli"], 9),
      ...Array.from({ length: 8 }, (_, i) => r(i + 2, "DevTools", [], i)),
    ];
    const out = pickRivals(me, [...pool, ...pool]);
    expect(out).toHaveLength(5);
    expect(new Set(out.map((x) => x.id)).size).toBe(5);
    expect(out.some((x) => x.id === 1)).toBe(false);
  });
  it("gives a repo with no sector only topic rivals", () => {
    const out = pickRivals({ ...me, sector: null }, [
      r(2, "DevTools", [], 99),
      r(3, "DevTools", ["cli", "rust"], 1),
    ]);
    expect(out.map((x) => x.id)).toEqual([3]);
  });
});

describe("matchTopics", () => {
  it("drops empty topics and lowercases", () => {
    expect(matchTopics(["Rust", "awesome", "hacktoberfest", "rust"])).toEqual(["rust"]);
  });
});

describe("topic-stuffed repos", () => {
  it("can't match from another sector on two of twenty topics", () => {
    const stuffed = Array.from({ length: 18 }, (_, i) => `t${i}`).concat(["cli", "rust"]);
    expect(pickRivals(me, [r(2, "Web", stuffed, 999)])).toEqual([]);
  });
  it("rank below a repo sharing as many topics out of fewer", () => {
    const stuffed = Array.from({ length: 10 }, (_, i) => `t${i}`).concat(["cli", "rust"]);
    const out = pickRivals(me, [
      r(2, "DevTools", stuffed, 999),
      r(3, "DevTools", ["cli", "rust", "x"], 1),
    ]);
    expect(out.map((x) => x.id)).toEqual([3, 2]);
  });
});

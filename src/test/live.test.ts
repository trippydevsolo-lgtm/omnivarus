import { describe, expect, it } from "vitest";
import { bucketOf, keysFor, minGap, parseLivePing, runAt } from "@/lib/live";

describe("parseLivePing", () => {
  it("accepts known kinds and drops extra fields", () => {
    expect(parseLivePing({ kind: "readings", stars: 999 })).toEqual({ kind: "readings" });
    expect(parseLivePing({ kind: "room", room: "repo:a/b" })).toEqual({
      kind: "room",
      room: "repo:a/b",
    });
  });
  it("rejects unknown or malformed pings", () => {
    expect(parseLivePing(null)).toBeNull();
    expect(parseLivePing("readings")).toBeNull();
    expect(parseLivePing({ kind: "drop-tables" })).toBeNull();
    expect(parseLivePing({ kind: 1 })).toBeNull();
  });
  it("ignores a room name that isn't safe", () => {
    expect(parseLivePing({ kind: "room", room: "<script>" })).toEqual({ kind: "room" });
    expect(parseLivePing({ kind: "room", room: "x".repeat(200) })).toEqual({ kind: "room" });
    expect(parseLivePing({ kind: "votes", room: "a" })).toEqual({ kind: "votes" });
  });
});

describe("keysFor", () => {
  it("maps each kind to the queries it makes stale", () => {
    expect(keysFor({ kind: "readings" })).toEqual([["radar"]]);
    expect(keysFor({ kind: "qday" })).toContainEqual(["pq"]);
    expect(keysFor({ kind: "watch" })).toEqual([["community", "public-counts"]]);
    expect(keysFor({ kind: "room", room: "sector:ai" })[0]).toEqual([
      "community",
      "room",
      "sector:ai",
    ]);
    expect(keysFor({ kind: "roadmap" })).toEqual([["roadmap"]]);
  });
});

describe("throttle", () => {
  it("runs at once the first time and after the gap", () => {
    expect(runAt(undefined, 1_000, 5_000)).toBe(1_000);
    expect(runAt(0, 10_000, 5_000)).toBe(10_000);
  });
  it("waits out the gap otherwise", () => {
    expect(runAt(10_000, 12_000, 60_000)).toBe(70_000);
  });
  it("adds at most 3 s of jitter", () => {
    expect(runAt(undefined, 0, 5_000, 1)).toBe(3_000);
    expect(runAt(undefined, 0, 5_000, 7)).toBe(3_000);
  });
  it("throttles readings harder than community counts", () => {
    expect(minGap("readings")).toBeGreaterThan(minGap("votes"));
  });
  it("keeps one bucket per discussion room", () => {
    expect(bucketOf({ kind: "room", room: "a" })).not.toBe(bucketOf({ kind: "room", room: "b" }));
    expect(bucketOf({ kind: "votes" })).toBe("votes");
  });
});

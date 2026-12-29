import { describe, expect, it } from "vitest";
import { effectiveAsc, isVoteSort, resultSortReady, voteSortReady } from "./sort-availability";
import type { ResultRow } from "./call-results";

const row = (n: number, p: Partial<ResultRow> = {}): ResultRow =>
  ({
    c: {} as never,
    n,
    g7: "hit",
    g30: "pending",
    latest: 7,
    since: null,
    pct7: 0.2,
    pct30: null,
    pctNow: 0.3,
    ...p,
  }) as ResultRow;

describe("vote sorts", () => {
  it("knows which sorts are vote sorts", () => {
    expect(isVoteSort("watched")).toBe(true);
    expect(isVoteSort("sig_docs")).toBe(true);
    expect(isVoteSort("momentum")).toBe(false);
  });
  it("is off with no votes, on with one, and on when the check failed", () => {
    const none = { watched: 0, sig_boost: 0, sig_prod: 0, sig_docs: 0 };
    expect(voteSortReady(none, "sig_boost")).toBe(false);
    expect(voteSortReady({ ...none, sig_boost: 1 }, "sig_boost")).toBe(true);
    expect(voteSortReady({ ...none, sig_boost: 1 }, "watched")).toBe(false);
    expect(voteSortReady(null, "watched")).toBe(true);
  });
  it("runs vote sorts highest first only", () => {
    expect(effectiveAsc("watched", true)).toBe(false);
    expect(effectiveAsc("stars", true)).toBe(true);
    expect(effectiveAsc("stars", false)).toBe(false);
  });
});

describe("Results sorts", () => {
  it("needs two graded Calls", () => {
    expect(resultSortReady([row(1)], "newest")).toBe(false);
    expect(resultSortReady([row(1), row(2)], "newest")).toBe(true);
    expect(resultSortReady([row(1), row(2)], "oldest")).toBe(true);
  });
  it("needs two Calls with the number sorted on", () => {
    const two = [row(1), row(2)];
    expect(resultSortReady(two, "pct7")).toBe(true);
    expect(resultSortReady(two, "pct30")).toBe(false);
    expect(resultSortReady([row(1, { pct30: 0.1 }), row(2, { pct30: 0.4 })], "pct30")).toBe(true);
    expect(resultSortReady([row(1), row(2, { pctNow: null })], "now")).toBe(false);
  });
});

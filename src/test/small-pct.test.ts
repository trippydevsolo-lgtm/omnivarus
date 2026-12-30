import { describe, expect, it } from "vitest";
import { dailyPct, sharePct } from "@/lib/small-pct";

describe("dailyPct", () => {
  it("keeps two decimals for ordinary growth", () => {
    expect(dailyPct(0.1234)).toEqual("+0.12%");
    expect(dailyPct(-1.5)).toEqual("−1.50%");
  });
  it("shows small growth instead of +0.00%", () => {
    expect(dailyPct(0.0042)).toEqual("+0.004%");
    expect(dailyPct(-0.0421)).toEqual("−0.042%");
  });
  it("prints < once a value is too small to print", () => {
    expect(dailyPct(0.0002)).toEqual("<+0.001%");
  });
  it("prints a real zero as 0%", () => {
    expect(dailyPct(0)).toEqual("0%");
  });
});

describe("sharePct", () => {
  it("rounds big shares and keeps one decimal under 1%", () => {
    expect(sharePct(12.4)).toEqual("12%");
    expect(sharePct(0.43)).toEqual("0.4%");
  });
  it("prints <0.1% rather than 0.0%", () => {
    expect(sharePct(0.03)).toEqual("<0.1%");
    expect(sharePct(0)).toEqual("0%");
  });
});

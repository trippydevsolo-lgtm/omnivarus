import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Compare uses the shared matte card surface, like the Screener and Weekly movers.
const compare = readFileSync("src/routes/compare.tsx", "utf8");

describe("compare cards", () => {
  it("repo slots, verdicts, chart, metric cards and table sit on the card surface", () => {
    expect(compare).toContain('className="card min-w-0"');
    expect(compare).toContain('className="card mt-4 p-3"');
    expect(compare).toContain('className="card min-w-0 pb-4"');
    expect(compare).toContain('className="card mt-4 hidden overflow-x-auto md:block"');
    expect(compare).toContain('className="card-foot');
    expect(compare).not.toContain('className="panel');
  });
  it("names wrap at the slash instead of being cut off", () => {
    expect(compare).toContain("<wbr />");
    expect(compare).not.toContain("truncate");
  });
  it("a winning cell is marked by text, not a green tint", () => {
    expect(compare).not.toContain("bg-signal/10 font-bold");
  });
  it("info tips sit beside the tab, so the tab's cut corner never clips their tap area", () => {
    expect(compare).not.toMatch(/card-tab[^<]*<InfoTip/);
  });
});

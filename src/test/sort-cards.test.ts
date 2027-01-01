import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Sorting sits in one sort card above the list on every screen size, phones included.
const read = (p: string) => readFileSync(p, "utf8");

describe("Sort cards on every screen", () => {
  it("list pages put their sort controls in the shared sort card", () => {
    for (const p of [
      "src/routes/screener.tsx",
      "src/routes/movers.tsx",
      "src/routes/calls_.called.tsx",
      "src/routes/calls_.results.tsx",
      "src/routes/authors.tsx",
      "src/components/sector-intel-table.tsx",
    ])
      expect(read(p), p).toContain("T.bar");
    expect(read("src/routes/calls_.evidence.tsx")).toContain('className="card mt-6 grid');
  });
  it("the Screener sort card is not hidden on phones and the top row has no second sort", () => {
    const s = read("src/routes/screener.tsx");
    expect(s).not.toContain('T.bar, "hidden md:flex');
    expect(s).not.toContain('<label className="min-w-0 md:hidden">');
  });
  it("the Sectors desktop table and the smaller tables use the card and table styles", () => {
    const intel = read("src/components/sector-intel-table.tsx");
    expect(intel).toContain('className="card max-lg:hidden"');
    expect(intel).toContain("rank2(");
    expect(read("src/components/builder-portfolio.tsx")).toContain("T.headRow");
    expect(read("src/components/sector-history-chart.tsx")).toContain("T.headRow");
  });
});

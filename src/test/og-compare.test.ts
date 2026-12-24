// A shared comparison's preview picture: names side by side, measured numbers only.
import { describe, expect, it } from "vitest";

import { compareCardSvg } from "@/lib/og-card";

describe("compare preview card", () => {
  it("names each repo and keeps the owner on short names", () => {
    const svg = compareCardSvg({
      repos: [
        { fullName: "vuejs/core", stars: "55.4K", growth7: "+0.35%" },
        { fullName: "angular/angular", stars: "102K", growth7: "Warming up" },
      ],
    });
    expect(svg).toContain("VUEJS/CORE VS ANGULAR");
    expect(svg).toContain("Warming up");
    expect(svg).toContain("HEAD-TO-HEAD");
  });
  it("draws at most four and survives none", () => {
    const r = { fullName: "o/repo-x", stars: "1K", growth7: "+1%" };
    expect(compareCardSvg({ repos: [r, r, r, r, r] }).match(/STARS · 7-DAY/g)).toHaveLength(4);
    expect(compareCardSvg({ repos: [] })).toContain("<svg");
  });
});

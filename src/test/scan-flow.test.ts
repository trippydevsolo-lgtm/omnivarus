import { describe, expect, it } from "vitest";

import { currentStep, shareMarkdown, shareText, stepStates } from "@/lib/scan-flow";

describe("scanner flow", () => {
  it("places the visitor on the right step", () => {
    expect(currentStep(false, false)).toBe("choose");
    expect(currentStep(true, false)).toBe("scan");
    expect(currentStep(true, true)).toBe("read");
  });
  it("marks earlier steps done and later ones to do", () => {
    expect(stepStates("scan")).toEqual({
      choose: "done",
      scan: "now",
      read: "todo",
      share: "todo",
    });
  });
  it("writes share text without a fake score", () => {
    expect(shareText("a/b", "No public-key crypto detected", null)).not.toMatch(/\/100/);
    expect(shareText("a/b", "Not ready", 40)).toContain("40/100");
    expect(shareMarkdown("a/b", "Not ready", "https://x/scanner?repo=a%2Fb")).toBe(
      "[a/b: Not ready on the FirstBlip post-quantum scanner](https://x/scanner?repo=a%2Fb)",
    );
  });
});

describe("scanner examples", () => {
  it("only suggests repos the leaderboard rescans weekly", async () => {
    const { SCAN_EXAMPLES } = await import("@/lib/scan-flow");
    const { QDAY_LIBRARIES } = await import("@/lib/qday");
    const listed = new Set(QDAY_LIBRARIES.map((l) => l.repo));
    for (const r of SCAN_EXAMPLES) expect(listed.has(r)).toBe(true);
  });
});

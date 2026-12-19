import { describe, expect, it } from "vitest";

import { LEGAL_COUNTRY, LEGAL_OPERATOR } from "@/components/legal";
import { PHASES } from "@/lib/roadmap";

describe("legal details", () => {
  it("names the operator and country exactly as given", () => {
    expect(LEGAL_OPERATOR).toBe("MA AMOD");
    expect(LEGAL_COUNTRY).toBe("South Africa");
  });

  it("marks Phase 1 complete once legal details and share images are live", () => {
    const phase1 = PHASES[0]!;
    expect(phase1.items.every((i) => i.status === "shipped")).toBe(true);
  });
});

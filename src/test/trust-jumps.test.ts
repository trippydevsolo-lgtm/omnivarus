import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { TRUST_JUMPS } from "@/components/trust-jumps";

// Every jump link on Trust & security must land on an anchor that every repo gets, never on an
// adaptive panel that may be missing or folded away.
const src = ["src/components/dossier.tsx", "src/components/people-safety.tsx"]
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

describe("Trust & security jump links", () => {
  it("points every link at an anchor that exists", () => {
    for (const j of TRUST_JUMPS) {
      expect(src.includes(`id="${j.id}"`) || src.includes(`anchor("${j.id}"`), j.id).toBe(true);
    }
  });
  it("has unique ids", () => {
    const ids = TRUST_JUMPS.map((j) => j.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("never links to an adaptive panel", () => {
    for (const j of TRUST_JUMPS) expect(j.id.startsWith("panel-"), j.id).toBe(false);
  });
});

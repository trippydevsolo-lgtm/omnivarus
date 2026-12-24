import { describe, expect, it } from "vitest";
import { fixed1 } from "./signals";

describe("fixed1", () => {
  it("never shows -0.0", () => {
    expect(fixed1(-0.04)).toBe("0.0");
    expect(fixed1(-0)).toBe("0.0");
    expect(fixed1(0)).toBe("0.0");
  });
  it("keeps real values and signs", () => {
    expect(fixed1(-0.05)).toBe("-0.1");
    expect(fixed1(-12.34)).toBe("-12.3");
    expect(fixed1(73.25)).toBe("73.3");
  });
});

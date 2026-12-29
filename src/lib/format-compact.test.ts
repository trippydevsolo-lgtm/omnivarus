import { describe, expect, it } from "vitest";
import { exactCount, formatCompact } from "./signals";

describe("formatCompact", () => {
  it("always rounds down, so a short count never shows more than the real one", () => {
    expect(formatCompact(1555)).toBe("1.5K");
    expect(formatCompact(1999)).toBe("1.9K");
    expect(formatCompact(2300)).toBe("2.3K");
    expect(formatCompact(99_999)).toBe("99.9K");
    expect(formatCompact(155_999)).toBe("155K");
    expect(formatCompact(999_999)).toBe("999K");
    expect(formatCompact(1_999_999)).toBe("1.9M");
    expect(formatCompact(12_900_000)).toBe("12M");
  });
  it("keeps small counts exact", () => {
    expect(formatCompact(0)).toBe("0");
    expect(formatCompact(999)).toBe("999");
  });
  it("writes exact counts with comma groups", () => {
    expect(exactCount(1555)).toBe("1,555");
    expect(exactCount(18013)).toBe("18,013");
  });
});

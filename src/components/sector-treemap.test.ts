import { describe, expect, it } from "vitest";

import { phoneNameSize, softBreaks } from "./sector-treemap";

describe("phone Heat tile names", () => {
  it("keeps the default size when the longest word fits", () => {
    expect(phoneNameSize("Rust", 120)).toBe(11);
  });
  it("shrinks long words, but never below 9px", () => {
    expect(phoneNameSize("Observability", 90)).toBeLessThan(11);
    expect(phoneNameSize("Cybersecurity", 40)).toBe(9);
  });
  it("adds soft hyphens only to known long words", () => {
    expect(softBreaks("Cybersecurity")).toBe("Cyber\u00adsecurity");
    expect(softBreaks("Networking & VPN")).toBe("Network\u00ading & VPN");
    expect(softBreaks("Go")).toBe("Go");
  });
});

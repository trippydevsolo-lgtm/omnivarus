import { describe, expect, it } from "vitest";

import { isNewPage, isNewSector, isNewSince, NEW_FOR_DAYS } from "@/lib/new-badges";

const at = (d: string) => Date.parse(`${d}T12:00:00Z`);

describe("New badges", () => {
  it("shows from the go-live day for 14 days, then goes away by itself", () => {
    expect(NEW_FOR_DAYS).toBe(14);
    expect(isNewSince("2026-12-24", at("2026-12-23"))).toBe(false);
    expect(isNewSince("2026-12-24", at("2026-12-24"))).toBe(true);
    expect(isNewSince("2026-12-24", at("2027-01-06"))).toBe(true);
    expect(isNewSince("2026-12-24", at("2027-01-07"))).toBe(false);
  });
  it("covers the new pages and sectors only", () => {
    expect(isNewPage("/calls/called", at("2026-12-25"))).toBe(true);
    expect(isNewPage("/screener", at("2026-12-25"))).toBe(false);
    expect(isNewSector("Observability", at("2026-12-25"))).toBe(true);
    expect(isNewSector("Rust", at("2026-12-25"))).toBe(false);
    expect(isNewSector(null, at("2026-12-25"))).toBe(false);
  });
  it("marks the pages that went live on 1 Jan 2027 until 15 Jan", () => {
    for (const p of [
      "/about",
      "/developers",
      "/support",
      "/pricing",
      "/partners",
      "/calls/evidence",
    ]) {
      expect(isNewPage(p, at("2027-01-01"))).toBe(true);
      expect(isNewPage(p, at("2027-01-14"))).toBe(true);
      expect(isNewPage(p, at("2027-01-15"))).toBe(false);
    }
  });
});

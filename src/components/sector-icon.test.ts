import { Radar } from "lucide-react";
import { describe, expect, it } from "vitest";

import { sectorIcon } from "@/components/sector-icon";
import { SECTOR_NAMES } from "@/lib/sectors";

describe("sectorIcon", () => {
  it("gives every live sector its own icon", () => {
    const icons = SECTOR_NAMES.map(sectorIcon);
    expect(icons).not.toContain(Radar);
    expect(new Set(icons).size).toBe(SECTOR_NAMES.length);
  });
  it("falls back to the radar for a sector it doesn't know", () => {
    expect(sectorIcon("Not a sector")).toBe(Radar);
  });
});

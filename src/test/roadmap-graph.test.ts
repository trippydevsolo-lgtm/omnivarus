import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { PHASES } from "@/lib/roadmap";

const SRC = readFileSync(join(__dirname, "../components/roadmap-page.tsx"), "utf8");

describe("roadmap commit graph", () => {
  it("dates only shipped items, with real calendar days", () => {
    for (const item of PHASES.flatMap((p) => p.items)) {
      if (!item.date) continue;
      expect(item.status, item.id).toBe("shipped");
      expect(item.date, item.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${item.date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(item.date);
    }
  });

  it("keeps a HEAD marker and the old #phase and #item anchors", () => {
    expect(SRC).toContain("HEAD → main");
    expect(SRC).toContain("id={phase.id}");
    expect(SRC).toContain("id={`item-${item.id}`}");
  });

  it("does not claim the 100 speed score still holds", () => {
    const speed = PHASES.flatMap((p) => p.items).find((i) => i.id === "speed-pass");
    expect(speed?.text).not.toMatch(/now scores/);
    expect(speed?.text).toMatch(/vary/);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

import { movesPage } from "@/lib/builders.server";
import { BACKUP_TABLES } from "@/lib/drive-backup";
import { MOVES_PAGE, RISING_PAGE } from "@/lib/builders";

const move = (i: number) => ({
  login: `b${i}`,
  followers: 1000 + i,
  move: "started" as const,
  // Newest first, as the database returns them.
  moved_at: new Date(Date.UTC(2027, 0, 1) - i * 3_600_000).toISOString(),
  repo: { full_name: `o/r${i}`, owner: "o", name: `r${i}`, stars: 10, sector: "devtools" },
});
const all = Array.from({ length: 50 }, (_, i) => move(i));

describe("Builder moves pages", () => {
  it("pages the whole history 24 at a time, newest first", () => {
    expect(MOVES_PAGE).toBe(24);
    const p1 = movesPage(all, 1, false);
    expect(p1).toMatchObject({ total: 50, pages: 3, page: 1 });
    expect(p1.rows).toHaveLength(24);
    expect(p1.rows[0]!.login).toBe("b0");
    expect(movesPage(all, 3, false).rows).toHaveLength(2);
    expect(p1.first).toBe(all[49]!.moved_at);
  });
  it("flips to oldest first and clamps a page that does not exist", () => {
    expect(movesPage(all, 1, true).rows[0]!.login).toBe("b49");
    expect(movesPage(all, 99, false).page).toBe(3);
    expect(movesPage([], 4, false)).toMatchObject({ total: 0, pages: 1, page: 1, first: null });
  });
});

describe("Rising history", () => {
  const page = readFileSync("src/routes/authors.tsx", "utf8");
  it("shows 12 rising builders a page with a day picker kept in the address", () => {
    expect(RISING_PAGE).toBe(12);
    expect(page).toContain('data-testid="rising-day"');
    expect(page).toMatch(/day: z\s*\.string\(\)/);
  });
  it("is copied in the Sunday Drive backup", () => {
    expect(BACKUP_TABLES.map((t) => t.table)).toContain("rising_daily");
  });
  it("the tick records it once a day", () => {
    const tick = readFileSync("src/routes/api.public.jobs.tick.tsx", "utf8");
    expect(tick).toContain("recordRisingDay");
  });
});

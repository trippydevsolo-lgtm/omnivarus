import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Admin pages must look like any missing page to non-admins: gated, and no "admin" in the tab title.
describe("admin pages stay hidden", () => {
  for (const file of ["src/routes/admin.site.tsx", "src/routes/admin.reports.tsx"]) {
    it(file, () => {
      const src = readFileSync(file, "utf8");
      expect(src).toContain("<AdminGate>");
      expect(src).toMatch(/title: "Omnivarus"/);
      expect(src).not.toContain("with an admin account");
      expect(src).toContain('name: "robots", content: "noindex"');
    });
  }
  it("gate shows the normal 404 to non-admins", () => {
    const src = readFileSync("src/components/admin-gate.tsx", "utf8");
    expect(src).toContain("return <NotFound />");
  });
});

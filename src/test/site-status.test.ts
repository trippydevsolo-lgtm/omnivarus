import { describe, expect, it } from "vitest";

import { MAINTENANCE_DEFAULT, MAINTENANCE_MAX, maintenanceView } from "@/lib/site-status";

import { latestFunction, latestMigrationWith } from "./sql";

describe("maintenance banner", () => {
  it("shows only when the setting is clearly on", () => {
    expect(maintenanceView({ on: true, message: "Back at 14:00 UTC" })).toEqual({
      on: true,
      message: "Back at 14:00 UTC",
    });
    for (const off of [null, undefined, "on", [], {}, { on: "true" }, { on: 1 }, { on: false }])
      expect(maintenanceView(off).on).toBe(false);
  });

  it("uses the standard wording when no message is set, and keeps a message to one short line", () => {
    expect(maintenanceView({ on: true, message: "   " }).message).toBe(MAINTENANCE_DEFAULT);
    expect(maintenanceView({ on: true }).message).toBe(MAINTENANCE_DEFAULT);
    const long = maintenanceView({ on: true, message: `a\n\n b ${"x".repeat(400)}` }).message;
    expect(long.startsWith("a b x")).toBe(true);
    expect(long.length).toBe(MAINTENANCE_MAX);
  });

  it("only admins can change the setting", () => {
    const sql = latestMigrationWith("CREATE TABLE public.site_settings") ?? "";
    const writes = [...sql.matchAll(/ON public\.site_settings FOR (INSERT|UPDATE)[^;]*;/g)];
    expect(writes.map((m) => m[1])).toEqual(["INSERT", "UPDATE"]);
    for (const m of writes) {
      expect(m[0]).toContain("TO authenticated");
      expect(m[0]).toContain("public.has_role(auth.uid(), 'admin')");
    }
    expect(sql).not.toMatch(/ON public\.site_settings FOR (DELETE|ALL)/);
    expect(sql).not.toMatch(/GRANT[^;]*(INSERT|UPDATE|DELETE|ALL)[^;]*site_settings TO[^;]*anon/);
  });
  it("visitors can read only the maintenance setting", () => {
    const sql = latestMigrationWith("on public.site_settings\n  for select to anon") ?? "";
    expect(sql).toMatch(/drop policy if exists "Anyone can read site settings"/);
    expect(sql).toMatch(/for select to anon\s+using \(key = 'maintenance'\)/);
  });
  it("a member can only check their own role", () => {
    expect(latestFunction("has_role")).toMatch(/_user_id = \(select auth\.uid\(\)\)/);
  });
});

import { describe, expect, it } from "vitest";

import { landingSafeChecks } from "@/lib/landing-safe";

const NOW = Date.parse("2027-01-01T12:00:00Z");
const base = { flagged: false, license: "MIT", pushed_at: "2027-01-01T08:00:00Z" };

describe("landing Is it safe? list", () => {
  it("shows the stored file checks instead of Not read yet", () => {
    const checks = landingSafeChecks(
      {
        ...base,
        details: { securityPolicy: true, securityPolicyOrg: false, dependabot: false, root: [] },
      },
      NOW,
    );
    const byId = (id: string) => checks.find((c) => c.id === id);
    expect(byId("policy")?.state).toBe("found");
    expect(byId("policy")?.note).toBe("SECURITY.md found");
    expect(byId("updates")?.state).toBe("none");
  });

  it("keeps Not read yet when the details were never read", () => {
    const checks = landingSafeChecks({ ...base, details: null }, NOW);
    expect(checks.find((c) => c.id === "policy")?.note).toBe("Not read yet");
  });

  it("says Pushed today, Pushed yesterday, then the day count", () => {
    const note = (pushed: string) =>
      landingSafeChecks({ ...base, pushed_at: pushed }, NOW).find((c) => c.id === "push");
    expect(note("2027-01-01T08:00:00Z")?.note).toBe("Pushed today");
    expect(note("2026-12-31T08:00:00Z")?.note).toBe("Pushed yesterday");
    const old = note("2026-12-20T08:00:00Z");
    expect(old?.note).toBe("{days} days since last push");
    expect(old?.days).toBe("12");
  });
});

describe("malware guard wording", () => {
  it("says No flags or Flagged, never Not found", async () => {
    const { landingSafeChecks, safeCheckStateLabel } = await import("@/lib/landing-safe");
    const clean = landingSafeChecks({ ...base }, Date.parse("2027-01-02T00:00:00Z"))[0]!;
    const hit = landingSafeChecks(
      { ...base, flagged: true },
      Date.parse("2027-01-02T00:00:00Z"),
    )[0]!;
    expect(safeCheckStateLabel(clean)).toBe("No flags");
    expect(safeCheckStateLabel(hit)).toBe("Flagged");
  });
});

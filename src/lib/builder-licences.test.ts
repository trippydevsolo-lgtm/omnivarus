import { describe, expect, it } from "vitest";

import { builderLicences } from "./builder-licences";

describe("builderLicences", () => {
  it("needs two repos", () => {
    expect(builderLicences([{ full_name: "a/x", license: "MIT" }])).toBeNull();
  });

  it("groups by tier, biggest first, with ids", () => {
    const l = builderLicences([
      { full_name: "a/1", license: "MIT" },
      { full_name: "a/2", license: "Apache-2.0" },
      { full_name: "a/3", license: "MIT" },
      { full_name: "a/4", license: "GPL-3.0" },
      { full_name: "a/5", license: "NOASSERTION" },
      { full_name: "a/6", license: null },
    ])!;
    expect(l.repos).toBe(6);
    expect(l.groups[0]).toMatchObject({ tier: "Permissive", count: 3 });
    expect(l.groups[0]!.ids).toEqual([
      { id: "MIT", count: 2 },
      { id: "Apache-2.0", count: 1 },
    ]);
    const custom = l.groups.find((g) => g.tier === "Custom")!;
    expect(custom.ids).toEqual([]);
    expect(l.groups.map((g) => g.tier)).toEqual([
      "Permissive",
      "Strong copyleft",
      "Custom",
      "Unspecified",
    ]);
  });
});

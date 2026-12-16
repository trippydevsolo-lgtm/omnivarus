import { describe, expect, it } from "vitest";

import { firstCallDay, hitRecord } from "@/lib/early";
import { guardFlags, publicFindings, textHits } from "@/lib/guard";

const clean = { description: "A fast HTTP router for Go", topics: ["go", "http"] };
const ids = (input: Parameters<typeof guardFlags>[0]) => guardFlags(input).map((f) => f.id);

describe("malware guard", () => {
  it("leaves an ordinary repo unflagged", () => {
    expect(guardFlags({ ...clean, root: [{ path: "src", type: "dir" }, { path: "build.bat", type: "file" }, { path: "go.mod", type: "file" }] })).toEqual([]);
  });

  it("flags cracks, cheats, free premium, stealers and password-protected downloads by wording", () => {
    expect(ids({ description: "Photoshop 2026 cracked + keygen", topics: [] })).toContain("text-crack");
    expect(ids({ description: "Valorant aimbot, undetected", topics: [] })).toContain("text-cheat");
    expect(ids({ description: "Get free premium in one click", topics: [] })).toContain("text-premium");
    expect(ids({ description: "Discord token grabber and stealer", topics: [] })).toContain("text-stealer");
    expect(textHits("Download setup.zip, password: 2026")).toContain("text-archive");
    expect(ids({ ...clean, readmeHits: ["text-crack"] })).toEqual(["readme-crack"]);
  });

  it("does not flag defensive tools or cheat sheets", () => {
    expect(ids({ description: "YARA rules for stealer detection and malware analysis", topics: [] })).toEqual([]);
    expect(ids({ description: "A git cheat sheet", topics: [] })).toEqual([]);
  });

  it("flags droppers only in near-empty repos", () => {
    const bare = [{ path: "README.md", type: "file" as const }];
    expect(ids({ ...clean, root: [...bare, { path: "Setup.exe", type: "file" }] })).toEqual(["root-binary"]);
    expect(ids({ ...clean, root: [...bare, { path: "screensaver.scr", type: "file" }] })).toEqual(["root-binary"]);
    expect(ids({ ...clean, root: [...bare, { path: "run.bat", type: "file" }] })).toEqual(["root-script"]);
    expect(ids({ ...clean, root: [...bare, { path: "install.ps1", type: "file" }] })).toEqual(["root-script"]);
    expect(ids({ ...clean, root: [...bare, { path: "loader.min.js", type: "file" }] })).toEqual(["root-packed"]);
  });

  it("flags a star spike on a brand-new account with no real commits, and only that combination", () => {
    const spike = { ...clean, gain24h: 400, ownerAgeDays: 5, commits90d: 1 };
    expect(ids(spike)).toEqual(["activity-spike"]);
    expect(ids({ ...spike, ownerAgeDays: 900 })).toEqual([]);
    expect(ids({ ...spike, commits90d: 60 })).toEqual([]);
    expect(ids({ ...spike, gain24h: null })).toEqual([]);
  });

  it("flags a dependency on a listed malicious package", () => {
    expect(ids({ ...clean, maliciousDeps: 1 })).toEqual(["osv-malicious"]);
  });

  it("describes findings on public pages as counts only", () => {
    expect(publicFindings(2, 0)).toBe("2 known-vulnerable dependencies · 0 published advisories");
    expect(publicFindings(1, null)).toBe("1 known-vulnerable dependency");
  });
});

describe("running hit rate", () => {
  it("counts only checked calls", () => {
    const record = hitRecord([
      { stars_at_call: 100, stars_7d: 115, stars_30d: null },
      { stars_at_call: 100, stars_7d: 105, stars_30d: 130 },
      { stars_at_call: 100, stars_7d: null, stars_30d: null },
    ]);
    expect(record).toEqual({ calls: 3, checked7: 2, hits7: 1, checked30: 1, hits30: 1 });
  });

  it("puts the first possible call 7 days after the first reading", () => {
    expect(firstCallDay("2026-12-14T10:13:01Z")).toBe("21 Dec");
    expect(firstCallDay(null)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { docsOnlyRoot, guardFlags, isHidden, readmeDownload, readmeProgramLink } from "@/lib/guard";
import { downloadPrecheckPick, lurePrecheckPick } from "@/lib/lure-precheck";
import { guessSector } from "@/lib/sectors";

// Shape of kathaleenprahm/Disk-sentinel-cli (hidden 29 Dec 2026): README and LICENSE only, download badges for a
// .ps1 and an .msi, and a "git clone" of a .rar. No homepage, so the GitHub Pages lure check never fired.
const LURE_README = `# DiskSentinel CLI
[![Download PS1](https://shields.io)](https://github.com/x/Disk-sentinel-cli/releases/download/v1.0.0/DiskSentinel.ps1)
[![Download MSI](https://shields.io)](https://github.com/x/Disk-sentinel-cli/releases/download/v1.0.0/DiskSentinel.msi)
\`\`\`bash
git clone https://github.com/x/Disk-sentinel-cli/releases/download/v1.0.0/DiskSentinel.rar
python disk_sentinel.py
\`\`\``;
const DOCS_ROOT = [
  { path: "LICENSE", type: "file" as const },
  { path: "README.md", type: "file" as const },
];

describe("README download-button lure", () => {
  it("finds the Disk-sentinel shape", () => {
    expect(readmeProgramLink(LURE_README)).toBe(true);
    expect(docsOnlyRoot(DOCS_ROOT)).toBe(true);
    expect(readmeDownload(LURE_README, DOCS_ROOT)).toBe(true);
  });

  it("hides a fresh repo", () => {
    const flags = guardFlags({
      description: "Disk health CLI",
      topics: [],
      root: DOCS_ROOT,
      readmeDownload: true,
      ownerAgeDays: 14,
      repoAgeDays: 1,
    });
    expect(flags.map((f) => f.id)).toEqual(["root-download"]);
    expect(isHidden(flags)).toBe(true);
  });

  it("only marks a repo from an older account for review, even a brand-new repo", () => {
    // saieno/FF6-HD2D: account from 2015, repo 3 days old, a Windows .zip with 13,000 downloads and checksums.
    for (const repoAgeDays of [3, 400]) {
      const flags = guardFlags({
        description: null,
        topics: [],
        root: DOCS_ROOT,
        readmeDownload: true,
        ownerAgeDays: 4000,
        repoAgeDays,
      });
      expect(flags[0]?.id).toBe("root-download");
      expect(flags[0]?.level).toBe("review");
      expect(isHidden(flags)).toBe(false);
    }
  });

  it("only marks for review when the owner's age was not read", () => {
    const flags = guardFlags({
      description: null,
      topics: [],
      root: DOCS_ROOT,
      readmeDownload: true,
      repoAgeDays: 1,
    });
    expect(isHidden(flags)).toBe(false);
  });

  it("leaves repos that ship their source alone", () => {
    const root = [...DOCS_ROOT, { path: "src", type: "dir" as const }];
    expect(readmeDownload(LURE_README, root)).toBe(false);
    expect(
      readmeDownload(LURE_README, [...DOCS_ROOT, { path: "main.py", type: "file" as const }]),
    ).toBe(false);
    expect(
      readmeDownload(LURE_README, [...DOCS_ROOT, { path: "package.json", type: "file" as const }]),
    ).toBe(false);
  });

  it("needs a link to a program, script or archive file", () => {
    expect(readmeProgramLink("See https://github.com/x/y/releases for downloads")).toBe(false);
    expect(readmeProgramLink("Read https://example.com/guide.md and https://x.dev/setup")).toBe(
      false,
    );
    expect(readmeProgramLink("[Get it](https://x.dev/files/App-Setup.exe)")).toBe(true);
    expect(readmeProgramLink("download https://x.dev/a.zip?v=2")).toBe(true);
    expect(readmeDownload("An awesome list of links.", DOCS_ROOT)).toBe(false);
  });

  it("never fires on more than 8 top-level entries", () => {
    const root = Array.from({ length: 9 }, (_, i) => ({ path: `n${i}.md`, type: "file" as const }));
    expect(readmeDownload(LURE_README, root)).toBe(false);
  });
});

describe("download precheck picking", () => {
  const now = Date.parse("2026-12-29T11:00:00Z");
  const repo = (over: Record<string, unknown>) => ({
    id: 1,
    full_name: "kathaleenprahm/Disk-sentinel-cli",
    homepage: null,
    gain_24h: null,
    stars: 419,
    repo_created_at: "2026-12-28T16:03:49Z",
    flag_reasons: [],
    details: null,
    ...over,
  });

  it("picks a fresh spiky repo with no homepage that the Pages lure check skips", () => {
    const r = repo({});
    expect(lurePrecheckPick([r], new Map(), now)).toEqual([]);
    expect(downloadPrecheckPick([r], new Map(), now)).toEqual([r]);
  });

  it("skips repos with stored details, old repos, slow repos, hidden ones and ones read this week", () => {
    expect(downloadPrecheckPick([repo({ details: { root: [] } })], new Map(), now)).toEqual([]);
    expect(
      downloadPrecheckPick([repo({ repo_created_at: "2026-10-01T00:00:00Z" })], new Map(), now),
    ).toEqual([]);
    expect(downloadPrecheckPick([repo({ stars: 20 })], new Map(), now)).toEqual([]);
    expect(
      downloadPrecheckPick(
        [repo({ flag_reasons: [{ id: "manual-lure", label: "x", detail: "y" }] })],
        new Map(),
        now,
      ),
    ).toEqual([]);
    expect(downloadPrecheckPick([repo({})], new Map([[1, now - 3_600_000]]), now)).toEqual([]);
  });

  it("reads at most 3 an hour, most stars first", () => {
    const many = [1, 2, 3, 4].map((id) => repo({ id, stars: 100 * id }));
    expect(downloadPrecheckPick(many, new Map(), now).map((r) => r.id)).toEqual([4, 3, 2]);
  });
});

describe("C# and Windows desktop apps sort to Desktop Apps", () => {
  it("sorts the two repos that stayed unsorted on 29 Dec", () => {
    expect(
      guessSector(
        ["csharp", "disk-usage", "dotnet", "local-first", "system-monitor", "windows", "wpf"],
        "C#",
      ),
    ).toBe("Desktop Apps");
    expect(
      guessSector(
        ["cross-platform", "csharp", "desktop", "dotnet", "gpu", "gui", "macos", "ui-framework"],
        "C#",
      ),
    ).toBe("Desktop Apps");
  });

  it("leaves a repo with no topics and no sorted language unsorted rather than guessing", () => {
    expect(guessSector([], "JavaScript")).toBe(null);
  });
});

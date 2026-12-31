import { describe, expect, it } from "vitest";

import {
  contribPaths,
  issueFacts,
  leansOnOne,
  majorOf,
  median,
  pullFacts,
  releaseFacts,
  spanParts,
} from "@/lib/upkeep";

const NOW = Date.parse("2026-12-31T00:00:00Z");
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

describe("releases", () => {
  it("reads the latest full release, cadence and 0.x", () => {
    const r = releaseFacts(
      [
        { tag_name: "v0.4.0", published_at: day(10) },
        { tag_name: "v0.5.0-rc1", published_at: day(2), prerelease: true },
        { tag_name: "v0.3.0", published_at: day(40) },
        { tag_name: "v0.2.0", published_at: day(70) },
        { tag_name: "draft", published_at: null, draft: true },
      ],
      NOW,
    );
    expect(r.latest?.tag).toBe("v0.4.0");
    expect(r.preview?.tag).toBe("v0.5.0-rc1");
    expect(r.gapDays).toBe(30);
    expect(r.preOne).toBe(true);
    expect(r.lastYear).toBe(3);
  });
  it("reads majors from common tag shapes", () => {
    expect(majorOf("16.0.0")).toBe(16);
    expect(majorOf("v1.2")).toBe(1);
    expect(majorOf("cli-v0.9.1")).toBe(0);
    expect(majorOf("@scope/pkg@2.1.0")).toBe(2);
    expect(majorOf("nightly")).toBeNull();
  });
  it("has no latest with no releases", () => {
    expect(releaseFacts([], NOW).latest).toBeNull();
  });
});

describe("pull requests and issues", () => {
  const pr = (h: number, assoc: string, merged = true, login = "a") => ({
    created_at: day(1),
    merged_at: merged ? new Date(NOW - 86_400_000 + h * 3_600_000).toISOString() : null,
    closed_at: day(0),
    author_association: assoc,
    user: { login, type: login.endsWith("[bot]") ? "Bot" : "User" },
  });
  it("gives a median only from 5 merged, and leaves bots out of the outside share", () => {
    const f = pullFacts([
      pr(1, "MEMBER"),
      pr(2, "CONTRIBUTOR"),
      pr(3, "NONE"),
      pr(4, "OWNER"),
      pr(5, "FIRST_TIME_CONTRIBUTOR"),
      pr(1, "NONE", true, "dependabot[bot]"),
      pr(0, "NONE", false),
    ]);
    expect(f.merged).toBe(6);
    expect(f.closedUnmerged).toBe(1);
    expect(f.mergeHours).toBe(2.5);
    expect(f.botMerged).toBe(1);
    expect(f.outsidePct).toBe(60);
    expect(pullFacts([pr(1, "NONE"), pr(2, "NONE")]).mergeHours).toBeNull();
  });
  it("leaves pull requests out of issues", () => {
    const iss = (h: number, reason: string | null = "completed", pull?: boolean) => ({
      created_at: day(5),
      closed_at: new Date(NOW - 5 * 86_400_000 + h * 3_600_000).toISOString(),
      state_reason: reason,
      ...(pull ? { pull_request: {} } : {}),
    });
    const f = issueFacts([
      iss(1),
      iss(2),
      iss(3, "not_planned"),
      iss(4),
      iss(5),
      iss(99, null, true),
    ]);
    expect(f.sampled).toBe(5);
    expect(f.closeHours).toBe(3);
    expect(f.notPlannedPct).toBe(20);
  });
  it("medians and spans", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(spanParts(5)).toEqual({ n: 5, unit: "h" });
    expect(spanParts(72)).toEqual({ n: 3, unit: "d" });
    expect(spanParts(24 * 30)).toEqual({ n: 4, unit: "w" });
    expect(spanParts(24 * 200)).toEqual({ n: 7, unit: "mo" });
  });
});

describe("contributing and one-person risk", () => {
  it("finds contributor files and folds template folders", () => {
    const c = contribPaths([
      "CONTRIBUTING.md",
      ".github/ISSUE_TEMPLATE/bug.yml",
      ".github/ISSUE_TEMPLATE/feature.yml",
      ".github/FUNDING.yml",
      "docs/CODE_OF_CONDUCT.md",
      "src/contributing.ts",
    ]);
    expect(c.map((x) => x.id)).toEqual(["contributing", "issue-templates", "conduct", "funding"]);
    expect(c[1]?.path).toBe(".github/ISSUE_TEMPLATE");
  });
  it("names one person at 75% or more, never a bot", () => {
    expect(
      leansOnOne(
        [
          { login: "x", count: 80 },
          { login: "y", count: 20 },
        ],
        100,
      ),
    ).toEqual({ login: "x", share: 80 });
    expect(leansOnOne([{ login: "x", count: 60 }], 100)).toBeNull();
    expect(
      leansOnOne(
        [
          { login: "dependabot[bot]", count: 90 },
          { login: "y", count: 10 },
        ],
        100,
      ),
    ).toBeNull();
    expect(leansOnOne([{ login: "x", count: 5 }], 5)).toBeNull();
  });
});

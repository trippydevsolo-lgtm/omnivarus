import { describe, expect, it } from "vitest";

import {
  daysOld,
  isStale,
  parseScorecard,
  previousNameCandidates,
  scorecardBand,
  SUPPLY_CHECKS,
  supplyChecks,
  viewerUrl,
} from "@/lib/scorecard";

const sample = {
  date: "2026-12-14T00:00:00Z",
  score: 7.3,
  scorecard: { version: "v5.7.0", commit: "d7552fb3cdc05e9f6426177d3328887304fce554" },
  checks: [
    { name: "Dangerous-Workflow", score: 10, reason: "no dangerous workflow patterns detected" },
    { name: "Pinned-Dependencies", score: 1, reason: "dependency not pinned by hash" },
    { name: "Signed-Releases", score: -1, reason: "no releases found" },
    { name: "Branch-Protection", score: 5, reason: "branch protection is not maximal" },
    { name: "Fuzzing", score: 0, reason: "project is not fuzzed" },
    { bogus: true },
  ],
};

describe("OpenSSF Scorecard", () => {
  it("parses the public API shape", () => {
    const c = parseScorecard(sample);
    expect(c).toMatchObject({ status: "ok", score: 7.3, date: "2026-12-14", version: "v5.7.0" });
    if (c?.status === "ok") expect(c.checks).toHaveLength(5);
  });

  it("rejects malformed answers instead of guessing", () => {
    expect(parseScorecard(null)).toBeNull();
    expect(parseScorecard({ score: "high", date: "2026-12-14" })).toBeNull();
    expect(parseScorecard({ score: 5 })).toBeNull();
    expect(parseScorecard({ score: 5, date: "yesterday" })).toBeNull();
  });

  it("clamps the overall score to 0-10", () => {
    expect(parseScorecard({ score: 14, date: "2026-12-14" })).toMatchObject({ score: 10 });
  });

  it("maps check scores to plain states; -1 and missing are Not decided", () => {
    const c = parseScorecard(sample)!;
    const by = Object.fromEntries(supplyChecks(c).map((v) => [v.name, v]));
    expect(by["Dangerous-Workflow"]).toMatchObject({ state: "pass", score: 10 });
    expect(by["Branch-Protection"]).toMatchObject({ state: "partial", score: 5 });
    expect(by["Pinned-Dependencies"]).toMatchObject({ state: "fail", score: 1 });
    expect(by["Signed-Releases"]).toMatchObject({ state: "unknown", score: null });
    expect(by["SBOM"]).toMatchObject({ state: "unknown", score: null });
  });

  it("shows only supply-chain checks, in a fixed order", () => {
    const views = supplyChecks(parseScorecard(sample)!);
    expect(views.map((v) => v.name)).toEqual(SUPPLY_CHECKS.map((c) => c.name));
    expect(views.some((v) => v.name === "Fuzzing")).toBe(false);
  });

  it("gives nothing for a repo Scorecard hasn't scanned", () => {
    expect(supplyChecks({ status: "not-scanned" }).every((v) => v.state === "unknown")).toBe(true);
  });

  it("bands and freshness", () => {
    expect(scorecardBand(8)).toBe("Strong");
    expect(scorecardBand(6.2)).toBe("Fair");
    expect(scorecardBand(4)).toBe("Weak");
    expect(scorecardBand(3.9)).toBe("Poor");
    const now = Date.parse("2026-12-19T12:00:00Z");
    expect(daysOld("2026-12-14", now)).toBe(5);
    expect(isStale("2026-12-14", now)).toBe(false);
    expect(isStale("2026-11-01", now)).toBe(true);
  });

  it("links the public viewer", () => {
    expect(viewerUrl("facebook/react")).toBe(
      "https://scorecard.dev/viewer/?uri=github.com/facebook/react",
    );
  });
});

describe("previous-name candidates for Scorecard", () => {
  it("finds facebook/react in React's older README, same name first", () => {
    const readme =
      "[![CI](https://github.com/facebook/react/actions/workflows/ci.yml/badge.svg)](https://github.com/facebook/react/actions) " +
      "See https://github.com/react/react-old.git and https://github.com/reactjs/react.dev and https://github.com/react/react.";
    expect(previousNameCandidates(readme, "react", "react")).toEqual([
      "facebook/react",
      "react/react-old",
    ]);
  });

  it("never offers the current name or unrelated repos, and caps the list", () => {
    expect(
      previousNameCandidates("github.com/React/React github.com/vercel/next.js", "react", "react"),
    ).toEqual([]);
    const many = ["a", "b", "c", "d", "e"].map((o) => `github.com/${o}/react`).join(" ");
    expect(previousNameCandidates(many, "react", "react")).toHaveLength(3);
  });
});

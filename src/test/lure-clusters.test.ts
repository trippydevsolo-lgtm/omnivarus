import { describe, expect, it } from "vitest";

import {
  type ClusterRepo,
  findClusters,
  pairSignals,
  starTwins,
  templateTail,
} from "@/lib/lure-clusters";

let n = 0;
const repo = (over: Partial<ClusterRepo> & { fullName: string }): ClusterRepo => {
  const [owner = "", name = ""] = over.fullName.split("/");
  return {
    id: ++n,
    owner,
    stars: 385,
    momentum: 60,
    createdAt: "2026-12-13T10:00:00Z",
    flagged: false,
    homepage: `https://${owner.toLowerCase()}.github.io/${name}/`,
    description: null,
    readme: `${name} - Monitoring agent for your hosts on Windows 10/11`,
    ownerSince: "2026-12-07T18:00:00Z",
    commits: 8,
    ...over,
  };
};

describe("templateTail", () => {
  it("reads the end of the first line, skipping markup", () => {
    expect(
      templateTail("# New Relic - Observability and APM agent on Windows 10/11 &nbsp;&nbsp;"),
    ).toBe("agent on windows 10/11");
    expect(templateTail("Grafana")).toBeNull();
    expect(templateTail(null)).toBeNull();
  });
});

describe("starTwins", () => {
  it("allows 2% or 3 stars, never tiny repos", () => {
    expect(starTwins(385, 390)).toBe(true);
    expect(starTwins(385, 420)).toBe(false);
    expect(starTwins(20, 21)).toBe(false);
  });
});

describe("pairSignals", () => {
  it("ignores two repos by one owner or made weeks apart", () => {
    expect(pairSignals(repo({ fullName: "a/x" }), repo({ fullName: "a/y" }))).toEqual([]);
    expect(
      pairSignals(
        repo({ fullName: "a/x" }),
        repo({ fullName: "b/y", createdAt: "2026-12-30T10:00:00Z" }),
      ),
    ).toEqual([]);
  });
});

describe("findClusters", () => {
  it("groups a fake-download operation and keeps hidden members to explain it", () => {
    const lures = [
      repo({ fullName: "FloresKemal/new-relic" }),
      repo({ fullName: "akosuak463/prometheus", stars: 388 }),
      repo({ fullName: "Codeappcli50/grafana", stars: 382, flagged: true }),
    ];
    const real = [
      repo({
        fullName: "grafana/alloy",
        ownerSince: "2014-01-01T00:00:00Z",
        commits: 100,
        homepage: "https://grafana.com",
      }),
      repo({
        fullName: "prometheus/exporter",
        ownerSince: "2012-01-01T00:00:00Z",
        commits: 100,
        homepage: null,
      }),
    ];
    const found = findClusters([...lures, ...real]);
    expect(found).toHaveLength(1);
    const c = found[0]!;
    expect(c.members.map((m) => m.fullName).sort()).toEqual(lures.map((m) => m.fullName).sort());
    expect(c.flagged).toBe(1);
    expect(c.listed.map((m) => m.fullName)).not.toContain("Codeappcli50/grafana");
  });
  it("doesn't link real repos that only happen to share a launch week and star count", () => {
    const real = ["x/one", "y/two", "z/three"].map((fullName) =>
      repo({
        fullName,
        ownerSince: "2019-01-01T00:00:00Z",
        commits: 100,
        homepage: null,
        readme: null,
      }),
    );
    expect(findClusters(real)).toEqual([]);
  });
  it("leaves out a pair with no hidden member", () => {
    expect(findClusters([repo({ fullName: "a/x" }), repo({ fullName: "b/y" })])).toEqual([]);
  });
});

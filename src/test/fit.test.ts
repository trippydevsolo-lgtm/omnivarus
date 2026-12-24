import { describe, expect, it } from "vitest";

import { fitRows, fitSettled, repoFit, type FitReadings } from "@/lib/fit";

const none: FitReadings = {
  deps: { status: "ok", listed: 10, pinned: 0 },
  infra: { status: "ok", checked: true, read: { docker: 0, compose: 0, k8s: 0, terraform: 0 } },
  cpp: { status: "ok", checked: true, applies: false, sources: 1 },
  mobile: {
    status: "ok",
    checked: true,
    applies: false,
    platforms: { android: false, ios: false },
    read: { manifest: 0, plist: 0 },
  },
  models: {
    status: "ok",
    checked: true,
    applies: false,
    counts: { pickleFiles: 0, safeFiles: 0, notebooks: 0, sourcesRead: 4 },
  },
  contracts: {
    status: "ok",
    checked: true,
    applies: false,
    counts: { contracts: 0, frameworks: 0 },
  },
  agent: { status: "ok", result: { isAgent: false, frameworks: [], agentTopics: [] } },
  identity: { status: "ok", result: { implemented: false, mentioned: false } },
  fit: { status: "ok", result: { authFamilies: [], cryptoLibs: 0, depsAvailable: true } },
};
const state = (r: FitReadings) => Object.fromEntries(fitRows(r).map((x) => [x.id, x.state]));

describe("repoFit", () => {
  it("names library families, counts crypto libraries, never names packages", () => {
    const f = repoFit([
      "pkg:pypi/pyjwt@2.8.0",
      "pkg:pypi/cryptography@42.0.0",
      "pkg:npm/%40auth/core@0.30.0",
      "pkg:npm/left-pad@1.0.0",
    ]);
    expect(f.authFamilies).toEqual(["JSON Web Tokens", "OAuth and OpenID Connect"]);
    expect(f.cryptoLibs).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(f)).not.toContain("pyjwt");
    expect(f.depsAvailable).toBe(true);
  });
  it("reports no dependency list", () => {
    expect(repoFit(null)).toEqual({ authFamilies: [], cryptoLibs: 0, depsAvailable: false });
  });
});

describe("fitRows", () => {
  it("marks everything not applicable for a plain repo", () => {
    expect(state(none)).toEqual({
      deps: "none",
      infra: "none",
      cpp: "none",
      mobile: "none",
      models: "none",
      contracts: "none",
      agent: "none",
      identity: "none",
    });
  });
  it("turns panels on from the same evidence the panels use", () => {
    const rows = fitRows({
      ...none,
      deps: { status: "ok", listed: 80, pinned: 58 },
      infra: { status: "ok", checked: true, read: { docker: 3, compose: 0, k8s: 0, terraform: 1 } },
      cpp: { status: "ok", checked: true, applies: true, sources: 87 },
      mobile: {
        status: "ok",
        checked: true,
        applies: true,
        platforms: { android: true, ios: true },
        read: { manifest: 2, plist: 1 },
      },
      models: {
        status: "ok",
        checked: true,
        applies: true,
        counts: { pickleFiles: 2, safeFiles: 1, notebooks: 0, sourcesRead: 12 },
      },
      contracts: {
        status: "ok",
        checked: true,
        applies: true,
        counts: { contracts: 9, frameworks: 1 },
      },
      agent: { status: "ok", result: { isAgent: true, frameworks: ["MCP"], agentTopics: [] } },
      fit: {
        status: "ok",
        result: { authFamilies: ["JSON Web Tokens"], cryptoLibs: 1, depsAvailable: true },
      },
    });
    expect(rows.every((r) => r.state === "match")).toBe(true);
    const ev = Object.fromEntries(rows.map((r) => [r.id, r.evidence]));
    expect(ev["deps"]?.[0]).toEqual({
      text: "{n} pinned versions in GitHub's dependency list",
      vars: { n: 58 },
    });
    expect(ev["infra"]).toHaveLength(2);
    expect(ev["mobile"]).toHaveLength(2);
    expect(ev["models"]).toHaveLength(2);
    expect(ev["contracts"]?.[0]?.vars).toEqual({ n: 9 });
    expect(ev["agent"]?.[0]?.vars).toEqual({ name: "MCP" });
    expect(ev["identity"]?.[0]?.vars).toEqual({ name: "JSON Web Tokens" });
  });
  it("agent framework without isAgent stays off (same rule as the panel)", () => {
    expect(
      state({
        ...none,
        agent: { status: "ok", result: { isAgent: false, frameworks: ["MCP"], agentTopics: [] } },
      })["agent"],
    ).toBe("none");
  });
  it("passkey mention alone turns Identity on", () => {
    expect(
      state({
        ...none,
        identity: { status: "ok", result: { implemented: false, mentioned: true } },
      })["identity"],
    ).toBe("match");
  });
  it("keeps unreadable panels in place (unknown), never hidden", () => {
    const s = state({
      ...none,
      deps: { status: "ok", listed: null, pinned: 0 },
      infra: { status: "error" },
      cpp: { status: "ok", checked: false, applies: false, sources: 0 },
      agent: { status: "error" },
      identity: { status: "error" },
      fit: { status: "error" },
    });
    expect(s).toMatchObject({
      deps: "unknown",
      infra: "unknown",
      cpp: "unknown",
      agent: "unknown",
      identity: "unknown",
    });
  });
  it("settles only when every reading answered", () => {
    expect(fitSettled(none)).toBe(true);
    expect(fitSettled({ ...none, cpp: undefined })).toBe(false);
  });
});

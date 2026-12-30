import { describe, expect, it } from "vitest";
import { loginProblem, ownerMatches, ownerQuery } from "./owner-search";

describe("ownerQuery", () => {
  it("takes the owner part and ignores short or odd text", () => {
    expect(ownerQuery("anomalyco/blood")).toBe("anomalyco");
    expect(ownerQuery("@tiann")).toBe("tiann");
    expect(ownerQuery("a")).toBe("");
    expect(ownerQuery("rust game engine")).toBe("");
  });
});

describe("ownerMatches", () => {
  const rows = [
    { owner: "rustdesk", stars: 100 },
    { owner: "rust-lang", stars: 50 },
    { owner: "rust-lang", stars: 70 },
    { owner: "HuhDept", stars: 9 },
    { owner: "trustfall", stars: 900 },
    { owner: "Rust", stars: 1 },
  ];
  it("puts the exact login first, then prefix matches by repo count", () => {
    expect(ownerMatches("rust", rows).map((m) => m.login)).toEqual([
      "Rust",
      "rust-lang",
      "rustdesk",
      "trustfall",
    ]);
  });
  it("counts repos and stars per owner, case-insensitively", () => {
    expect(ownerMatches("RUST-LANG", rows)).toEqual([{ login: "rust-lang", repos: 2, stars: 120 }]);
  });
  it("caps the list", () => {
    expect(ownerMatches("rust", rows, 2)).toHaveLength(2);
  });
});

describe("loginProblem", () => {
  it("names why text can't be a login", () => {
    expect(loginProblem("a")).toBe("short");
    expect(loginProblem("%_")).toBe("chars");
    expect(loginProblem("<b>x</b>")).toBe("chars");
    expect(loginProblem("x".repeat(40))).toBe("long");
    expect(loginProblem(" @tiann ")).toBeNull();
    expect(loginProblem("anomalyco/opencode")).toBeNull();
  });
  it("never searches more than 39 characters", () => {
    expect(ownerQuery("x".repeat(40))).toBe("");
    expect(ownerQuery("x".repeat(39))).toBe("x".repeat(39));
  });
});

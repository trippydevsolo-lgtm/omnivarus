import { describe, expect, it } from "vitest";
import { ownerMatches, ownerQuery } from "./owner-search";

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

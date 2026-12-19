import { describe, expect, it } from "vitest";

import { guessSector } from "@/lib/sectors";
import { goTarget } from "@/lib/shortcuts";

describe("guessSector", () => {
  it("places a repo by a sector's own topic first", () => {
    expect(guessSector(["cryptography", "swift"], "Swift")).toBe("Identity & Crypto");
  });
  it("places a repo by a known topic alias", () => {
    expect(guessSector(["jwt"], "Java")).toBe("Identity & Crypto");
    expect(guessSector(["bitcoin"], null)).toBe("Web3");
  });
  it("falls back to a language with one clear home", () => {
    expect(guessSector([], "C++")).toBe("Systems");
    expect(guessSector(["windows"], "Swift")).toBe("Mobile");
    expect(guessSector([], "Rust")).toBe("Rust");
  });
  it("leaves a repo unplaced when nothing clearly fits", () => {
    expect(guessSector(["windows"], "JavaScript")).toBeNull();
    expect(guessSector([], "Java")).toBeNull();
    expect(guessSector([], null)).toBeNull();
  });
});

describe("goTarget", () => {
  it("maps the second key of a g shortcut to a page", () => {
    expect(goTarget("s")?.to).toBe("/screener");
    expect(goTarget("C")?.to).toBe("/calls");
    expect(goTarget("z")).toBeNull();
  });
});

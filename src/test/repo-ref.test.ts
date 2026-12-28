import { describe, expect, it } from "vitest";
import { parseRepoRef } from "@/lib/repo-ref";

describe("parseRepoRef", () => {
  it("reads owner/name and GitHub links", () => {
    expect(parseRepoRef("tiann/iDroid")).toEqual({ owner: "tiann", name: "iDroid" });
    expect(parseRepoRef(" https://github.com/okavang0/Okavango/ ")).toEqual({
      owner: "okavang0",
      name: "Okavango",
    });
    expect(parseRepoRef("github.com/a/b.git")).toEqual({ owner: "a", name: "b" });
    expect(parseRepoRef("https://www.github.com/a/b/tree/main/src?x=1")).toEqual({
      owner: "a",
      name: "b",
    });
  });
  it("leaves plain words and bad names alone", () => {
    expect(parseRepoRef("api client")).toBeNull();
    expect(parseRepoRef("rust")).toBeNull();
    expect(parseRepoRef("../x")).toBeNull();
    expect(parseRepoRef("a b/c")).toBeNull();
    expect(parseRepoRef("")).toBeNull();
  });
});

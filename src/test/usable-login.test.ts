import { describe, expect, it } from "vitest";

import { usableLogin } from "@/lib/people";

describe("usableLogin", () => {
  it("accepts a normal GitHub login", () => {
    expect(usableLogin("octocat")).toBe(true);
    expect(usableLogin("arjun-b17")).toBe(true);
  });

  it("rejects a missing login instead of reading it as the word undefined", () => {
    expect(usableLogin(undefined)).toBe(false);
    expect(usableLogin(null)).toBe(false);
    expect(usableLogin(42)).toBe(false);
  });

  it("rejects names that aren't logins", () => {
    expect(usableLogin("")).toBe(false);
    expect(usableLogin("Jane Doe")).toBe(false);
    expect(usableLogin("bot[bot]")).toBe(false);
  });
});

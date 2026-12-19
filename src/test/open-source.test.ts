import { describe, expect, it } from "vitest";
import { cleanContributors, cleanRepoStats, HELP_WAYS } from "@/lib/open-source";

const av = (id: number) => `https://avatars.githubusercontent.com/u/${id}?v=4`;

describe("cleanContributors", () => {
  it("drops bots and bad rows, sorts by commits", () => {
    const out = cleanContributors([
      { login: "alice", avatar_url: av(1), contributions: 3, type: "User" },
      { login: "dependabot[bot]", avatar_url: av(2), contributions: 50, type: "Bot" },
      { login: "lovable-dev[bot]", avatar_url: av(3), contributions: 90, type: "User" },
      { login: "bob", avatar_url: av(4), contributions: 10, type: "User" },
      { login: "evil", avatar_url: "javascript:alert(1)", contributions: 99 },
      { login: "<x>", avatar_url: av(5), contributions: 1 },
    ]);
    expect(out.map((c) => c.login)).toEqual(["bob", "alice"]);
    expect(out[0]?.url).toBe("https://github.com/bob");
  });
  it("handles a non-list answer and caps the count", () => {
    expect(cleanContributors({ message: "rate limited" })).toEqual([]);
    const many = Array.from({ length: 40 }, (_, i) => ({
      login: `u${i}`,
      avatar_url: av(i),
      contributions: i,
    }));
    expect(cleanContributors(many, 24)).toHaveLength(24);
  });
});

describe("cleanRepoStats", () => {
  it("reads counts and rejects partial answers", () => {
    expect(cleanRepoStats({ stargazers_count: 5, forks_count: 1, open_issues_count: 0 })).toEqual({
      stars: 5,
      forks: 1,
      issues: 0,
    });
    expect(cleanRepoStats({ stargazers_count: 5 })).toBeNull();
    expect(cleanRepoStats(null)).toBeNull();
  });
});

it("every way to help links somewhere public", () => {
  for (const w of HELP_WAYS)
    expect(w.href.startsWith("https://github.com/") || w.href.startsWith("/")).toBe(true);
});

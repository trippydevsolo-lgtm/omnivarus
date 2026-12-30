import { describe, expect, it } from "vitest";

import { builderCommitters } from "./builder-committers";

describe("builderCommitters", () => {
  it("is null with no people", () => {
    expect(builderCommitters([], "me")).toBeNull();
    expect(
      builderCommitters([{ repo_id: 1, login: "dependabot[bot]", commits: 4 }], "me"),
    ).toBeNull();
  });

  it("sums people across repos, keeps tools apart and works out the owner's share", () => {
    const c = builderCommitters(
      [
        { repo_id: 1, login: "Me", commits: 30 },
        { repo_id: 2, login: "me", commits: 30 },
        { repo_id: 1, login: "ann", commits: 20 },
        { repo_id: 2, login: "bob", commits: 20 },
        { repo_id: 1, login: "claude", commits: 50 },
        { repo_id: 3, login: "github-actions[bot]", commits: 9 },
      ],
      "ME",
    )!;
    expect(c).toMatchObject({ people: 3, repos: 2, commits: 100, tools: 2 });
    expect(c.ownerShare).toBeCloseTo(0.6);
    expect(c.top[0]).toEqual({ login: "Me", commits: 60, repos: 2, isOwner: true });
  });

  it("has no owner share for organisations", () => {
    const c = builderCommitters([{ repo_id: 1, login: "ann", commits: 3 }], "acme")!;
    expect(c.ownerShare).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { loadOpenSource } from "@/lib/open-source.server";

const av = "https://avatars.githubusercontent.com/u/1?v=4";
const repo = { stargazers_count: 1, forks_count: 0, open_issues_count: 2 };

describe("loadOpenSource", () => {
  it("uses GitHub's live numbers when it answers", async () => {
    const asked: string[] = [];
    const out = await loadOpenSource({
      github: async (p) => {
        asked.push(p);
        return p.endsWith("/contributors?per_page=50")
          ? [{ login: "trippy", avatar_url: av, contributions: 5 }]
          : repo;
      },
      lastReading: async () => {
        throw new Error("not needed");
      },
    });
    expect(asked).toEqual([
      "/repos/trippydevsolo-lgtm/omnivarus",
      "/repos/trippydevsolo-lgtm/omnivarus/contributors?per_page=50",
    ]);
    expect(out).toEqual({
      stats: { stars: 1, forks: 0, issues: 2 },
      statsFrom: "github",
      contributors: [{ login: "trippy", avatar: av, url: "https://github.com/trippy", commits: 5 }],
    });
  });

  it("falls back to our last hourly reading when GitHub doesn't answer", async () => {
    const out = await loadOpenSource({
      github: async () => null,
      lastReading: async () => ({ stars: 3, forks: 1, open_issues: 0 }),
    });
    expect(out).toEqual({
      stats: { stars: 3, forks: 1, issues: 0 },
      statsFrom: "reading",
      contributors: [],
    });
  });

  it("never throws, even when both reads fail", async () => {
    const out = await loadOpenSource({
      github: async () => {
        throw new Error("down");
      },
      lastReading: async () => {
        throw new Error("db down");
      },
    });
    expect(out).toEqual({ stats: null, statsFrom: null, contributors: [] });
  });
});

import { describe, expect, it } from "vitest";

import { fromHeaders, rateLevel, readRateLimit, toWarn, warningText } from "@/lib/rate-limit";

const body = {
  resources: {
    core: { limit: 5000, used: 6, remaining: 4994, reset: 1797833899 },
    search: { limit: 30, used: 27, remaining: 3, reset: 1797831666 },
    graphql: { limit: 5000, used: 5000, remaining: 0, reset: 1797833104 },
    scim: { limit: 15000, used: 0, remaining: 15000, reset: 1797835206 },
  },
};

describe("GitHub rate-limit watch", () => {
  it("reads core, search and GraphQL only, with a level each", () => {
    const v = readRateLimit(body);
    expect(v.map((b) => [b.resource, b.level])).toEqual([
      ["core", "ok"],
      ["search", "low"],
      ["graphql", "out"],
    ]);
  });

  it("drops missing or broken answers instead of guessing", () => {
    expect(readRateLimit(null)).toEqual([]);
    expect(readRateLimit({ message: "Bad credentials" })).toEqual([]);
    expect(readRateLimit({ resources: { core: { limit: "x" } } })).toEqual([]);
  });

  it("calls under 20% left Low", () => {
    expect(rateLevel({ limit: 100, used: 80, remaining: 20, reset: 1 })).toBe("ok");
    expect(rateLevel({ limit: 100, used: 81, remaining: 19, reset: 1 })).toBe("low");
    expect(rateLevel({ limit: 100, used: 100, remaining: 0, reset: 1 })).toBe("out");
  });

  it("warns once per limit per reset window", () => {
    const warned = new Map<string, number>();
    const v = readRateLimit(body);
    expect(toWarn(v, warned).map((b) => b.resource)).toEqual(["search", "graphql"]);
    expect(toWarn(v, warned)).toEqual([]);
    const next = v.map((b) => ({ ...b, reset: b.reset + 3600 }));
    expect(toWarn(next, warned).map((b) => b.resource)).toEqual(["search", "graphql"]);
  });

  it("reads the x-ratelimit headers of a normal answer", () => {
    const h = new Headers({
      "x-ratelimit-limit": "60",
      "x-ratelimit-remaining": "0",
      "x-ratelimit-used": "60",
      "x-ratelimit-reset": "1797833899",
      "x-ratelimit-resource": "core",
    });
    expect(fromHeaders(h)).toEqual({
      resource: "core",
      limit: 60,
      used: 60,
      remaining: 0,
      reset: 1797833899,
    });
    expect(fromHeaders(new Headers())).toBeNull();
  });

  it("writes a plain warning with the UTC reset time and no visitor data", () => {
    const [, search, graphql] = readRateLimit(body);
    expect(warningText(search!)).toBe(
      "GitHub search rate limit low: 3 of 30 left; resets at 05:41 UTC",
    );
    expect(warningText(graphql!)).toMatch(
      /^GitHub GraphQL rate limit used up \(5000 an hour\); resets at \d\d:\d\d UTC$/,
    );
  });
});

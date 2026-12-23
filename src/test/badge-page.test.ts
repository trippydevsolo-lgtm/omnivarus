import { describe, expect, it } from "vitest";

import { parseRepo } from "@/lib/badge-page.server";
import { badgeValue, type EmbedRepo } from "@/lib/embed";

const base: EmbedRepo = {
  full_name: "a/b",
  description: null,
  language: null,
  stars: 500,
  momentum: 0,
  v1h: 0,
  v24h: 0,
  v7d: 0,
  v1h_measured: true,
  v24h_measured: true,
  v7d_measured: true,
  flagged: false,
  spark: [],
  pq: undefined,
  call: null,
};

describe("Featured badge", () => {
  it("shows the Call number for a called repo, whatever its growth now", () => {
    expect(badgeValue({ ...base, call: { n: 2, at: "23 Dec 2026" } }, "featured")).toEqual({
      text: "called #2",
      tone: "good",
    });
  });
  it("shows breakout only on measured growth", () => {
    const hot = { ...base, v1h: 40, v24h: 80, v7d: 200, momentum: 90 };
    expect(badgeValue(hot, "featured").text).toBe("breakout");
    const estimated = { ...hot, v1h_measured: false, v24h_measured: false, v7d_measured: false };
    expect(badgeValue(estimated, "featured").text).toBe("tracked");
  });
  it("reads tracked otherwise, and hidden or not tracked like every badge", () => {
    expect(badgeValue(base, "featured")).toEqual({ text: "tracked", tone: "muted" });
    expect(badgeValue({ ...base, flagged: true, call: { n: 1, at: "x" } }, "featured").text).toBe(
      "hidden",
    );
    expect(badgeValue(null, "featured").text).toBe("not tracked");
  });
});

describe("parseRepo", () => {
  it("accepts owner/name and GitHub links", () => {
    expect(parseRepo("tiann/iDroid")).toEqual({ owner: "tiann", name: "iDroid" });
    expect(parseRepo(" https://github.com/tiann/iDroid.git ")).toEqual({
      owner: "tiann",
      name: "iDroid",
    });
    expect(parseRepo("github.com/tiann/iDroid/?tab=readme")).toEqual({
      owner: "tiann",
      name: "iDroid",
    });
  });
  it("rejects anything else", () => {
    for (const bad of ["", "tiann", "a/b/c", "https://gitlab.com/a/b", "a b/c", "../x"])
      expect(parseRepo(bad)).toBeNull();
  });
});

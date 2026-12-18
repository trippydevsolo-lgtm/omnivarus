import { describe, expect, it } from "vitest";

import {
  buildExport,
  exportFileName,
  MAX_IMPORT_BYTES,
  newOnly,
  normaliseLogin,
  normaliseRepo,
  parseImport,
} from "@/lib/watchlist-io";

describe("watchlist export", () => {
  it("builds a sorted, versioned file", () => {
    const out = buildExport(["b/two", "a/one"], ["zed", "amy"], new Date("2026-12-18T09:00:00Z"));
    expect(out).toMatchObject({
      format: "firstblip-watchlist",
      version: 1,
      watchlist: ["a/one", "b/two"],
      follows: ["amy", "zed"],
    });
    expect(exportFileName(new Date("2026-12-18T09:00:00Z"))).toBe(
      "firstblip-watchlist-2026-12-18.json",
    );
  });

  it("round-trips through import", () => {
    const file = JSON.stringify(buildExport(["vercel/next.js", "denoland/deno"], ["torvalds"]));
    expect(parseImport(file)).toEqual({
      watchlist: ["denoland/deno", "vercel/next.js"],
      follows: ["torvalds"],
      invalid: 0,
    });
  });
});

describe("watchlist import", () => {
  it("accepts URLs, FirstBlip links and .git suffixes", () => {
    expect(normaliseRepo("https://github.com/vercel/next.js/tree/canary")).toBe("vercel/next.js");
    expect(normaliseRepo("https://repo-radar-discovery.lovable.app/repo/denoland/deno")).toBe(
      "denoland/deno",
    );
    expect(normaliseRepo("git-owner/tool.git")).toBe("git-owner/tool");
    expect(normaliseLogin("@torvalds")).toBe("torvalds");
  });

  it("rejects things that aren't repo names", () => {
    expect(normaliseRepo("just-a-word")).toBeNull();
    expect(normaliseRepo("owner/..")).toBeNull();
    expect(normaliseRepo("<script>/x")).toBeNull();
    expect(normaliseLogin("bad-")).toBeNull();
  });

  it("reads plain text and CSV, skipping headers, duplicates and junk", () => {
    const r = parseImport(
      "full_name\nvercel/next.js\nVercel/Next.js\nnope\ndenoland/deno, oven-sh/bun",
    );
    expect(r.watchlist).toEqual(["vercel/next.js", "denoland/deno", "oven-sh/bun"]);
    expect(r.invalid).toBe(1);
  });

  it("reads a plain JSON array", () => {
    expect(parseImport('["a/b", 5, "c/d"]')).toEqual({
      watchlist: ["a/b", "c/d"],
      follows: [],
      invalid: 1,
    });
  });

  it("explains files it can't use", () => {
    expect(parseImport("").error).toMatch(/empty/);
    expect(parseImport("{oops").error).toMatch(/JSON/);
    expect(parseImport('{"hello":1}').error).toMatch(/No watchlist/);
    expect(parseImport("x".repeat(MAX_IMPORT_BYTES + 1)).error).toMatch(/too big/);
    expect(parseImport(Array.from({ length: 501 }, (_, i) => `o/r${i}`).join("\n")).error).toMatch(
      /more than 500/,
    );
  });

  it("only adds what isn't saved yet", () => {
    expect(newOnly(["Vercel/Next.js"], ["vercel/next.js", "a/b"])).toEqual(["a/b"]);
  });
});

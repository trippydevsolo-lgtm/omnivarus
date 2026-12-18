import { describe, expect, it } from "vitest";

import { ADULT_FILTER, isAdult } from "@/lib/adult";

const repo = (full_name: string, description: string | null, topics: string[] = []) => ({
  full_name,
  description,
  topics,
});

describe("adult-content filter", () => {
  it("hides adult repos by name, description or topic", () => {
    expect(isAdult(repo("someone/NSFW-AI-Image-Generator", "Image generator"))).toBe(true);
    expect(
      isAdult(repo("someone/tool", "Uncensored AI image and video generator for adults (18+)")),
    ).toBe(true);
    expect(isAdult(repo("someone/viewer", "A comics viewer", ["android", "e-hentai"]))).toBe(true);
    expect(isAdult(repo("someone/client", "跨平台成人内容聚合客户端"))).toBe(true);
  });

  it("keeps blockers, filters and detectors listed", () => {
    expect(
      isAdult(
        repo(
          "StevenBlack/hosts",
          "Consolidating hosts files. Optionally pick extensions for porn, social",
          ["porn-filter", "pornblocker"],
        ),
      ),
    ).toBe(false);
    expect(isAdult(repo("someone/nsfw-detector", "Detects NSFW images"))).toBe(false);
    expect(isAdult(repo("someone/bot-blocker", "Blocks porn referrers", ["porn-filter"]))).toBe(
      false,
    );
  });

  it("does not match words that only contain a term", () => {
    expect(isAdult(repo("oosexgang/hakios-xnu-kernel", "XNU kernel on Android phones"))).toBe(
      false,
    );
    expect(isAdult(repo("someone/sussex-maps", "Maps of Essex and Sussex"))).toBe(false);
    expect(isAdult(repo("someone/app", null, []))).toBe(false);
  });

  it("doubles backslashes inside the quoted or() filter", () => {
    expect(ADULT_FILTER.description).toContain("\\\\m");
    expect(ADULT_FILTER.name).not.toContain("\\\\m");
  });
});

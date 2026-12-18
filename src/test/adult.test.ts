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

  it("catches French/Spanish names and hot-photo promo wording", () => {
    expect(isAdult(repo("IA-pour-adultes/ai-best-video-tool", "Some tool"))).toBe(true);
    expect(isAdult(repo("someone/ia-para-adultos", "Some tool"))).toBe(true);
    expect(
      isAdult(
        repo("someone/tool", "Create hot AI photos and videos without all the annoying limits"),
      ),
    ).toBe(true);
    expect(
      isAdult(repo("someone/tool", "A generator", ["uncensored-ai-image-video-generator"])),
    ).toBe(true);
  });

  it("keeps uncensored local LLM tools and hot-reload tools listed", () => {
    expect(
      isAdult(
        repo("PurpleDoubleD/locally-uncensored", "The all-in-one local AI studio", ["local-llm"]),
      ),
    ).toBe(false);
    expect(
      isAdult(repo("51bodila/all-uncensored-ai", "Your own uncensored AI", ["uncensored"])),
    ).toBe(false);
    expect(isAdult(repo("someone/hot-reload", "Hot reload for images and videos in dev"))).toBe(
      false,
    );
  });

  it("catches AI companion promo spam", () => {
    expect(
      isAdult(
        repo(
          "jasersandi/AI-Girlfriend-Photo-Video-Generator",
          "AI girlfriend photo & video generator. Realistic or anime, uncensored for 18+.",
          ["ai-waifu", "hentai2read"],
        ),
      ),
    ).toBe(true);
    expect(isAdult(repo("x/y", "Anime character generator", ["ai-futa-generator"]))).toBe(true);
    expect(isAdult(repo("x/z", "AI girlfriend chat app", ["ai-girlfriend"]))).toBe(false);
    expect(isAdult(repo("x/w", "Runs on Node 18+, uncensored text model"))).toBe(false);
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

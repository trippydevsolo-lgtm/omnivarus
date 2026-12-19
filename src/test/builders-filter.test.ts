import { describe, expect, it } from "vitest";

import { ADULT_DEFENSIVE, ADULT_RE, ADULT_TAGS } from "@/lib/adult";
import { isListedRepo } from "@/lib/builders";

import { latestFunction } from "./sql";

// The two promo accounts that ranked #2 and #3 on Builders on 19 Dec 2026, as stored.
const SANDI = [
  {
    full_name: "jasersandi/AI-Girlfriend-Photo-Video-Generator",
    description:
      "AI girlfriend photo & video generator: create your own AI girlfriend or boyfriend, chat, and ask for custom photos and short videos. Realistic or anime, uncensored for 18+. Start free: https://dchai.in/g/github.com/sn",
    topics: ["9anime", "ai-futa-generator", "ai-waifu", "hentai2read", "janitor-ai"],
    flagged: false,
  },
  {
    full_name: "kesnsandi/Uncensored-AI-Image-Video-Generator",
    description:
      "Uncensored AI image & video generator for adults (18+). Design a realistic or anime character, then get photos and short videos of them right in the chat.",
    topics: ["ai-animation-generator", "ai-futa-generator", "ai-futanari-generator", "chatbot"],
    flagged: false,
  },
];

describe("Builders lists use the Screener's exclusions", () => {
  it("drops the Sandi adult promo repos", () => {
    for (const repo of SANDI) expect(isListedRepo(repo)).toBe(false);
  });

  it("drops repos the malware guard flagged and keeps ordinary ones", () => {
    const plain = {
      full_name: "googleapis/php-jwt",
      description: "PHP package for JWT",
      topics: ["jwt", "php"],
    };
    expect(isListedRepo({ ...plain, flagged: false })).toBe(true);
    expect(isListedRepo({ ...plain, flagged: true })).toBe(false);
  });

  it("keeps the database adult rule identical to src/lib/adult.ts", () => {
    const sql = latestFunction("is_adult_repo");
    expect(sql).not.toBeNull();
    expect(sql).toContain(ADULT_RE);
    expect(sql).toContain(ADULT_DEFENSIVE);
    for (const tag of ADULT_TAGS) expect(sql).toContain(`'${tag}'`);
  });

  it.each(["trending_authors", "rising_builders", "builder_graph", "builder_profile"])(
    "%s reads only listed repos",
    (name) => {
      const sql = latestFunction(name) ?? "";
      expect(sql).toContain("public.repos_listed");
      expect(sql).not.toContain("public.repos_visible");
      expect(sql).not.toMatch(/(from|join)\s+public\.repos\s/i);
    },
  );

  it("Followers trending leaves out builders whose every repo is hidden", () => {
    expect(latestFunction("follow_totals")).toContain("public.repos_listed");
  });
});

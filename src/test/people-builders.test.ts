import { describe, expect, it } from "vitest";

import { isAdult } from "@/lib/adult";
import { rankAuthors } from "@/lib/builders";
import { authorLabel, isRealLogin } from "@/lib/people";

const repo = (full_name: string, description: string | null, topics: string[] = []) => ({
  full_name,
  description,
  topics,
});

describe("adult filter v3", () => {
  it("catches the AI-Manga-Girl promo repo as stored (adult topics cut off)", () => {
    expect(
      isAdult(
        repo(
          "anbianpatrick/AI-Manga-Girl-Generator",
          "AI manga girl generator: design your own manga or anime heroine and get new pictures of her on request. Not a manga reader or downloader. Runs in the browser, 18+. Try it: https://dchai.in/g/github.com/ss",
          ["ai-chatbot", "anime-app", "animepahe"],
        ),
      ),
    ).toBe(true);
  });

  it("catches age-gate promises, promo terms and topics", () => {
    expect(isAdult(repo("x/a", "Spicy AI chat, 18+ only"))).toBe(true);
    expect(isAdult(repo("x/b", "Character maker for 18+ users"))).toBe(true);
    expect(isAdult(repo("x/c", "Doujinshi reader"))).toBe(true);
    expect(isAdult(repo("x/d", "Anime app", ["hanime"]))).toBe(true);
    expect(isAdult(repo("x/e", "Companion", ["virtual-girlfriend"]))).toBe(true);
  });

  it("keeps version numbers, waifu2x and companion chat apps listed", () => {
    expect(isAdult(repo("x/f", "Requires Node.js 18+. Start with npm i"))).toBe(false);
    expect(isAdult(repo("x/g", "Works with Python (3.10+) and Node (18+)"))).toBe(false);
    expect(isAdult(repo("nihui/waifu2x-ncnn-vulkan", "waifu2x converter"))).toBe(false);
    expect(isAdult(repo("x/h", "AI girlfriend chat app", ["ai-girlfriend"]))).toBe(false);
  });
});

describe("Builders full ranking", () => {
  const row = (owner: string, name: string, momentum: number, stars = 10) => ({
    owner,
    name,
    avatar_url: null,
    sector: "LLMs",
    stars,
    momentum,
  });

  it("sums momentum per owner and names the loudest repo", () => {
    const ranked = rankAuthors([row("a", "one", 5), row("b", "two", 9), row("a", "three", 7)]);
    expect(ranked.map((r) => r.owner)).toEqual(["a", "b"]);
    expect(ranked[0]).toMatchObject({ repos: 2, stars: 20, momentum: 12, top_repo: "three" });
  });

  it("breaks ties by stars, then name", () => {
    const ranked = rankAuthors([row("z", "x", 3, 5), row("y", "x", 3, 50), row("m", "x", 3, 5)]);
    expect(ranked.map((r) => r.owner)).toEqual(["y", "m", "z"]);
  });
});

describe("commit author labels", () => {
  it("names GitHub's unlinked-email placeholder for what it is", () => {
    expect(authorLabel("invalid-email-address")).toBe("Unlinked email");
    expect(isRealLogin("invalid-email-address")).toBe(false);
    expect(authorLabel("trippydevsolo-lgtm")).toBe("trippydevsolo-lgtm");
  });
});

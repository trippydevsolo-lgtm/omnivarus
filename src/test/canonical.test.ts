import { describe, expect, it } from "vitest";
import { SITE_ORIGIN, canonicalUrl, repoPath } from "@/lib/feeds";

describe("canonical address", () => {
  it("uses the custom domain", () => expect(SITE_ORIGIN).toBe("https://omnivarus.dev"));
  it("keeps the home page as /", () => expect(canonicalUrl("/")).toBe("https://omnivarus.dev/"));
  it("drops trailing slashes", () =>
    expect(canonicalUrl("/repo/a/b/")).toBe("https://omnivarus.dev/repo/a/b"));
});

describe("canonical address encoding", () => {
  it("encodes a decoded sector name once", () =>
    expect(canonicalUrl("/sector/Coding Agents")).toBe(
      "https://omnivarus.dev/sector/Coding%20Agents",
    ));
  it("does not double-encode an encoded path", () =>
    expect(canonicalUrl("/sector/AI%20%26%20Agents")).toBe(
      "https://omnivarus.dev/sector/AI%20%26%20Agents",
    ));
  it("matches the sitemap for an ampersand sector", () =>
    expect(canonicalUrl("/sector/AI & Agents")).toBe(
      "https://omnivarus.dev/sector/AI%20%26%20Agents",
    ));
  it("survives a malformed escape", () =>
    expect(canonicalUrl("/repo/a/%E0%A4%A")).toBe("https://omnivarus.dev/repo/a/%25E0%25A4%25A"));
  it("encodes repo paths the same way dossier canonicals do", () => {
    expect(repoPath("org/foo bar")).toBe("/repo/org/foo%20bar");
    expect(canonicalUrl(repoPath("org/foo bar"))).toBe("https://omnivarus.dev/repo/org/foo%20bar");
  });
});

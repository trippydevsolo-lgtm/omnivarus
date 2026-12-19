import { describe, expect, it } from "vitest";
import { SITE_ORIGIN, canonicalUrl } from "@/lib/feeds";

describe("canonical address", () => {
  it("uses the custom domain", () => expect(SITE_ORIGIN).toBe("https://omnivarus.dev"));
  it("keeps the home page as /", () => expect(canonicalUrl("/")).toBe("https://omnivarus.dev/"));
  it("drops trailing slashes", () =>
    expect(canonicalUrl("/repo/a/b/")).toBe("https://omnivarus.dev/repo/a/b"));
});

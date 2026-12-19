import { describe, expect, it } from "vitest";

import { callsCardSvg, drawable, fitLine, repoCardSvg, wrap } from "@/lib/og-card";
import { shareImage } from "@/lib/feeds";

describe("share images", () => {
  it("keeps only characters the font subsets can draw", () => {
    expect(drawable("Fast 🚀 “AI” 工具 tool")).toBe('Fast "AI" tool');
  });

  it("escapes repo text so it can't break the SVG", () => {
    const svg = repoCardSvg({
      fullName: "a/b",
      description: '<script>"x"</script> & co',
      stats: [],
    });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("&amp; co");
  });

  it("shrinks a long name, then cuts it", () => {
    const fit = fitLine("A".repeat(80), 72, 1072, 40, "display");
    expect(fit.size).toBe(40);
    expect(fit.text.endsWith("…")).toBe(true);
  });

  it("wraps a long description to two lines with an ellipsis", () => {
    const lines = wrap("word ".repeat(80).trim(), 30, 1072, 2, "body");
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith("…")).toBe(true);
  });

  it("shows Pending, never a made-up rate, before any call is graded", () => {
    const svg = callsCardSvg({ calls: 3, checked7: 0, hits7: 0, checked30: 0, hits30: 0 });
    expect(svg).toContain("Pending");
    expect(svg).not.toContain("NaN");
    expect(callsCardSvg({ calls: 4, checked7: 4, hits7: 1, checked30: 0, hits30: 0 })).toContain(
      "25%",
    );
  });

  it("points previews at omnivarus.dev with large-image cards", () => {
    const tags = shareImage("/api/public/og/calls", "x");
    expect(tags).toContainEqual({
      property: "og:image",
      content: "https://omnivarus.dev/api/public/og/calls",
    });
    expect(tags).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
  });
});

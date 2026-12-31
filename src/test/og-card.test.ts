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
      "1 of 4",
    );
    expect(callsCardSvg({ calls: 5, checked7: 5, hits7: 1, checked30: 0, hits30: 0 })).toContain(
      "20%",
    );
  });

  it("adds the hour to a picture address that already has a query", () => {
    const tags = shareImage(
      "/api/public/og/compare?a=x/y&b=z/w",
      "x",
      new Date("2027-01-05T14:00:00Z"),
    );
    expect(tags).toContainEqual({
      property: "og:image",
      content: "https://omnivarus.dev/api/public/og/compare?a=x/y&b=z/w&v=2027010514",
    });
  });

  it("points previews at omnivarus.dev with large-image cards", () => {
    const at = new Date("2026-12-31T09:41:00Z");
    const tags = shareImage("/api/public/og/calls", "x", at);
    expect(tags).toContainEqual({
      property: "og:image",
      content: "https://omnivarus.dev/api/public/og/calls?v=2026123109",
    });
    expect(tags).toContainEqual({
      name: "twitter:image",
      content: "https://omnivarus.dev/api/public/og/calls?v=2026123109",
    });
    expect(tags).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
  });
});

describe("dossier share image with a Call", () => {
  const base = {
    fullName: "tiann/iDroid",
    description: "An Android tool",
    stats: [["Stars", "18.8K"]] as [string, string][],
  };
  it("stamps the Call number, date and grade from stars", () => {
    const svg = repoCardSvg({
      ...base,
      call: {
        n: 1,
        calledAt: "21 Dec 2026",
        starsAtCall: "18.0K",
        sinceCall: "+4.4%",
        result7: "Due 28 Dec",
      },
    });
    expect(svg).toContain("CALLED #1 · 21 DEC 2026");
    expect(svg).toContain("Called at 18.0K stars · +4.4% since · 7-day grade: Due 28 Dec");
    expect(svg).not.toContain(">DOSSIER<");
  });
  it("keeps the plain DOSSIER label without a Call", () => {
    const svg = repoCardSvg(base);
    expect(svg).toContain(">DOSSIER<");
    expect(svg).not.toContain("CALLED #");
  });
});

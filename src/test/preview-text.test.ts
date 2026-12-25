import { describe, expect, it } from "vitest";

import { previewText } from "@/lib/feeds";
import { homeCardSvg } from "@/lib/og-card";

describe("previewText", () => {
  it("uses typographic quotes so a second escape can't show", () => {
    expect(previewText("the intelligence behind what's next")).toBe(
      "the intelligence behind what\u2019s next",
    );
    expect(previewText('a "fast" tool')).toBe("a \u201cfast\u201d tool");
    expect(previewText("'quoted'")).toBe("\u2018quoted\u2019");
  });

  it("leaves nothing hosting would escape", () => {
    const out = previewText(`Fast & simple <b> "x" it's`);
    expect(out).not.toMatch(/['"&<>]/);
    expect(out).toContain("Fast and simple");
  });

  it("keeps plain text as it is", () => {
    expect(previewText("ollama/ollama — Omnivarus dossier")).toBe(
      "ollama/ollama — Omnivarus dossier",
    );
  });
});

describe("home preview card", () => {
  it("shows the headline and the live counts", () => {
    const svg = homeCardSvg({ repos: 2289, sectors: 25, calls: 5 });
    expect(svg).toContain("SEE THE NEXT BREAKOUT");
    expect(svg).toContain("2,289");
    expect(svg).toContain(">25<");
    expect(svg).toContain(">5<");
  });
});

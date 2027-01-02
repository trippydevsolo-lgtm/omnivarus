// Docs, Community and Roadmap on the card design (2 Jan 2027): sections, lists and forms sit on
// `card`, the shared empty/loading note uses the card surface, and an upvote you gave is outlined,
// not solid green (one solid-green action per screen).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(f, "utf8");

describe("docs, community and roadmap cards", () => {
  for (const f of [
    "src/components/docs-page.tsx",
    "src/components/community-page.tsx",
    "src/components/roadmap-page.tsx",
    "src/components/page-tabs.tsx",
  ]) {
    it(`${f} uses the card surface, not the old panel`, () => {
      const src = read(f);
      expect(src).not.toMatch(/className="panel[ "]/);
      expect(src).toMatch(/"card[ "]/);
    });
  }

  it("the shared empty and loading note is a card", () => {
    expect(read("src/components/kit.tsx")).toMatch(/"card label-mono flex-row items-center/);
  });

  it("a given upvote is outlined, not solid green", () => {
    const src = read("src/components/roadmap-page.tsx");
    expect(src).toContain('"border-signal bg-signal/10 text-signal"');
    expect(src).not.toContain(
      'state.voted\n      ? "border-signal bg-signal text-primary-foreground"',
    );
  });

  it("community room names wrap instead of being cut off", () => {
    expect(read("src/components/community-page.tsx")).not.toMatch(/\btruncate\b/);
  });
});

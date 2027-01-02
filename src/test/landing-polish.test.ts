import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Landing polish pass (2 Jan 2027): no layout jump on first paint, steady scan line, phone headings.
const read = (p: string) => readFileSync(p, "utf8");
const css = read("src/styles.css");
const landing = read("src/routes/index.tsx");
const chrome = read("src/components/site-chrome.tsx");
const tabbar = read("src/lib/use-tabbar-hidden.ts");

describe("Landing polish", () => {
  it("display and body fonts fall back to size-matched, Latin-only faces", () => {
    expect(css).toMatch(/--font-display: "Unbounded", "Unbounded Fallback"/);
    expect(css).toMatch(/--font-sans: "Space Grotesk", "Space Grotesk Fallback"/);
    const faces = css.match(/font-family: "(Unbounded|Space Grotesk) Fallback";[\s\S]*?\}/g) ?? [];
    expect(faces).toHaveLength(2);
    for (const f of faces) {
      expect(f).toContain("size-adjust:");
      expect(f).toContain("unicode-range: U+0000-00FF");
    }
  });
  it("the scan line moves with transform, never left", () => {
    const sweep = css.match(/@keyframes fx-sweep \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(sweep).toContain("translateX(100%)");
    expect(sweep).not.toMatch(/\bleft:/);
  });
  it("section headings are a step smaller on phones", () => {
    expect(landing).toContain('const H2 = "display-xl mt-2 uppercase max-sm:text-[1.75rem]"');
  });
  it("the phone tab bar hides while the header is tucked", () => {
    expect(chrome).toContain('root.setAttribute("data-nav-tucked", "")');
    expect(tabbar).toContain("const hidden = overHero || tucked;");
  });
  it("a link clicked or tapped to change page does not stop the tuck on the next page", () => {
    expect(chrome).toContain(`el.querySelector(":focus-visible, [aria-expanded='true']")`);
    expect(chrome).toContain('canHover.matches && el.matches(":hover")');
    expect(chrome).not.toContain('el.matches(":focus-within, :hover")');
  });
});

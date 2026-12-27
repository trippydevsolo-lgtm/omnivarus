import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Every page sets its own preview text, and the root never sets one for them:
// otherwise shared links would all repeat the homepage's title and description.
const dir = join(__dirname, "..", "routes");
const pages = readdirSync(dir).filter(
  (f) => f.endsWith(".tsx") && f !== "__root.tsx" && !/^(api|feeds|sitemaps?|admin)/.test(f),
);

describe("link previews", () => {
  it("root sets no og:title or og:description", () => {
    const root = readFileSync(join(dir, "__root.tsx"), "utf8");
    expect(root).not.toMatch(/property: "og:(title|description)"/);
  });

  it.each(pages)("%s sets its own og:title and og:description", (f) => {
    const src = readFileSync(join(dir, f), "utf8");
    if (!src.includes("head:")) return;
    if (src.includes("legalHead(")) return;
    expect(src).toMatch(/property: "og:title"/);
    expect(src).toMatch(/property: "og:description"/);
  });

  // Hosting copies og:title/og:description into twitter:* and escapes them again, so raw ' " &
  // showed on X as "&#x27;". Every preview value goes through previewText().
  it.each(pages)("%s passes its preview text through previewText", (f) => {
    const src = readFileSync(join(dir, f), "utf8");
    const raw = src.match(/property: "og:(title|description)",\s*content:(?!\s*previewText\()/g);
    expect(raw ?? []).toEqual([]);
  });
});

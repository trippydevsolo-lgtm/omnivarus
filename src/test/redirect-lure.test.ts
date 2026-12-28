import { describe, expect, it } from "vitest";
import { guardFlags, isHidden, offSiteHosts, redirectPage } from "@/lib/guard";

// Shape of jualatikah/rob (hidden 28 Dec): a "Preparing your download" page whose script reads the
// visitor's OS and sends them to a cheat site after a countdown.
const LURE_JS = `const BASE_REDIRECT_URL = "https://cheat4heaven.net/sosihui/robrun";
function detectPlatform() {
  const ua = (navigator.userAgent || navigator.vendor || "").toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  return "unknown";
}
setTimeout(function () { window.location.href = BASE_REDIRECT_URL; }, 5000);`;
const LURE_HTML = `<title>Preparing your download... · GitHub</title><script src="script.js"></script>`;
const ROOT = [
  { path: "LICENSE.md", type: "file" as const },
  { path: "index.html", type: "file" as const },
  { path: "script.js", type: "file" as const },
  { path: "style.css", type: "file" as const },
];
const base = { description: "Rob run", topics: [], root: ROOT };

describe("redirect-page lure check", () => {
  it("finds the fake download page shape", () => {
    expect(redirectPage(`${LURE_HTML}\n${LURE_JS}`)).toBe(true);
  });

  it("ignores links to GitHub itself", () => {
    expect(
      offSiteHosts("https://github.com/a/b https://a.github.io https://cdn.example.org/x"),
    ).toEqual(["cdn.example.org"]);
    expect(redirectPage(`location.href = "https://owner.github.io/download"; // download`)).toBe(
      false,
    );
  });

  it("needs a redirect, an outside site and an OS check or download wording together", () => {
    // Redirect to an outside site, but no OS check and no download wording: a plain "we moved" page.
    expect(redirectPage(`<meta http-equiv="refresh" content="0; url=https://newsite.dev">`)).toBe(
      false,
    );
    // Download wording and an outside link, but nothing sends the visitor anywhere.
    expect(redirectPage(`<a href="https://example.com/app">Download</a>`)).toBe(false);
    // A comparison is not a redirect.
    expect(redirectPage(`if (location == "https://x.dev") download()`)).toBe(false);
    expect(redirectPage(null)).toBe(false);
  });

  it("hides the repo when the account or repo is under 30 days old", () => {
    const flags = guardFlags({ ...base, redirectPage: true, ownerAgeDays: 44, repoAgeDays: 5 });
    expect(flags.map((f) => f.id)).toEqual(["root-redirect"]);
    expect(isHidden(flags)).toBe(true);
  });

  it("only marks older repos for review, so they stay listed", () => {
    const flags = guardFlags({ ...base, redirectPage: true, ownerAgeDays: 900, repoAgeDays: 400 });
    expect(flags[0]?.level).toBe("review");
    expect(isHidden(flags)).toBe(false);
  });

  it("never fires on a repo with more than 8 top-level entries", () => {
    const root = Array.from({ length: 9 }, (_, i) => ({ path: `f${i}.js`, type: "file" as const }));
    expect(
      guardFlags({ ...base, root, redirectPage: true, ownerAgeDays: 1, repoAgeDays: 1 }),
    ).toEqual([]);
  });
});

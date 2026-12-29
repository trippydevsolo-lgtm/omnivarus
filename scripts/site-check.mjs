// Live-site guard rail (v3 part 5, 29 Dec 2026): loads public pages at three viewport widths
// in a headless browser, runs axe for WCAG 2 A/AA problems, checks horizontal overflow, then
// follows every internal link found on the hub pages and fails on any that does not answer 200.
// Read-only: GET requests only, no sign-in, no forms. Run by .github/workflows/site-checks.yml; locally:
//   npm i --no-save playwright@1.65.2 axe-core@4.14.1 && npx playwright install chromium
//   SITE=https://omnivarus.dev node scripts/site-check.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const SITE = (process.env.SITE ?? "https://omnivarus.dev").replace(/\/$/, "");
const AXE_PAGES = [
  "/",
  "/auth",
  "/authors",
  "/badge",
  "/builders",
  "/calls",
  "/calls/board",
  "/calls/called",
  "/calls/finds",
  "/calls/method",
  "/calls/record",
  "/calls/results",
  "/changelog",
  "/changelog/method",
  "/community",
  "/community/rooms",
  "/compare",
  "/contact",
  "/cookies",
  "/disclaimer",
  "/docs",
  "/followers",
  "/github-repository-analytics",
  "/graph",
  "/movers",
  "/privacy",
  "/profile",
  "/qday",
  "/qday/leaderboard",
  "/repo/tiann/iDroid/trust",
  "/repo/tiann/iDroid",
  "/roadmap",
  "/roadmap/ideas",
  "/roadmap/requests",
  "/scanner",
  "/screener",
  "/sector/rust",
  "/sectors",
  "/status",
  "/takedown",
  "/terms",
  "/watchlist",
];
const VIEWPORTS = [
  { name: "narrow phone", width: 320, height: 800 },
  { name: "phone", width: 393, height: 850 },
  { name: "desktop", width: 1280, height: 900 },
];
const LINK_PAGES = [
  "/",
  "/docs",
  "/calls",
  "/sectors",
  "/changelog",
  "/repo/tiann/iDroid",
  "/status",
];
const MAX_LINKS = 200;

const axeSource = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const problems = [];

const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {},
);
const page = await browser.newPage({ viewport: { width: 393, height: 850 } });
const open = async (path) => {
  const res = await page.goto(SITE + path, { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.waitForTimeout(4000);
  return res?.status() ?? 0;
};

for (const viewport of VIEWPORTS) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  for (const path of AXE_PAGES) {
    const status = await open(path);
    if (status !== 200) {
      problems.push(`${path} (${viewport.name}): page answered ${status}`);
      continue;
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    if (overflow) problems.push(`${path} (${viewport.name}): page scrolls horizontally`);
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(() =>
      axe
        .run(document, { runOnly: ["wcag2a", "wcag2aa"] })
        .then((r) =>
          r.violations.map(
            (v) => `${v.id} (${v.impact}, ${v.nodes.length}x) ${v.nodes[0]?.target.join(" ")}`,
          ),
        ),
    );
    console.log(`axe ${path} (${viewport.name}): ${found.length} issue(s)`);
    for (const f of found) problems.push(`${path} (${viewport.name}): ${f}`);
  }
}

const links = new Set();
for (const path of LINK_PAGES) {
  if ((await open(path)) !== 200) continue;
  const hrefs = await page.evaluate(() =>
    [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href") ?? ""),
  );
  for (const h of hrefs) if (h.startsWith("/") && !h.startsWith("//")) links.add(h.split("#")[0]);
}
await browser.close();

const list = [...links].filter(Boolean).slice(0, MAX_LINKS);
console.log(`links: checking ${list.length} internal link(s)`);
for (const h of list) {
  let status = 0;
  try {
    const r = await fetch(SITE + h, {
      redirect: "follow",
      headers: {
        "user-agent": "omnivarus-site-check (+https://github.com/trippydevsolo-lgtm/omnivarus)",
      },
      signal: AbortSignal.timeout(20_000),
    });
    status = r.status;
  } catch {
    status = 0;
  }
  if (status !== 200) problems.push(`link ${h}: answered ${status || "no answer"}`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `- ${p}`).join("\n")}`);
  process.exit(1);
}
console.log("site check passed");

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import {
  COMPARE_MAX,
  LANDING_FAQ_ADVICE,
  LANDING_FAQ_FAKE,
  LANDING_TOOLS,
  LANDING_TOOLS_OMITTED,
  landingToolHref,
} from "@/lib/landing-tools";
import { docsHref } from "@/lib/docs-topics";

const ROOT = join(__dirname, "../..");
const ROUTES = join(ROOT, "src/routes");

function routeExists(href: string): boolean {
  const path = href.split("#")[0] ?? href;
  const files = readdirSync(ROUTES);
  if (path === "/qday") return files.includes("qday.index.tsx");
  if (path === "/docs/more") return files.includes("docs_.$topic.tsx");
  if (path === "/docs/pages") return files.includes("docs_.$topic.tsx");
  const name = path.replace(/^\//, "").replace(/\//g, ".");
  return files.includes(`${name}.tsx`) || files.includes(`${name}.index.tsx`);
}

async function mount(node: ReactNode) {
  const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
    await import("@tanstack/react-router");
  const router = createRouter({
    routeTree: createRootRoute({ component: () => node }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  const view = render(<RouterProvider router={router} />);
  await screen.findByRole("navigation", { name: "Public tools" }).catch(() => undefined);
  return view;
}

afterEach(cleanup);

describe("landing tools strip", () => {
  it("lists the public tools and leaves out admin pages and community rooms", () => {
    expect(LANDING_TOOLS.map((t) => t.label)).toEqual([
      "Screener",
      "Compare",
      "Calls",
      "Sectors",
      "Movers",
      "Builders",
      "Builder graph",
      "Watchlist",
      "Post-quantum scanner",
      "Q-Day clock",
      "Badges and embeds",
      "Public API",
      "RSS feeds",
    ]);
    const hrefs = LANDING_TOOLS.map(landingToolHref);
    expect(hrefs).toContain("/screener");
    expect(hrefs).toContain("/authors");
    expect(hrefs).toContain("/badge");
    expect(hrefs).toContain(docsHref("api"));
    expect(hrefs).toContain(docsHref("feeds"));
    expect(docsHref("api")).toBe("/docs/more#api");
    expect(docsHref("feeds")).toBe("/docs/pages#feeds");
    for (const href of hrefs) {
      expect(routeExists(href), href).toBe(true);
      expect(href.startsWith("/admin")).toBe(false);
      expect(href.startsWith("/community")).toBe(false);
    }
    for (const omitted of LANDING_TOOLS_OMITTED) {
      expect(hrefs).not.toContain(omitted);
    }
    expect(existsSync(join(ROUTES, "community_.rooms.tsx"))).toBe(true);
    expect(existsSync(join(ROUTES, "feeds.calls[.]xml.tsx"))).toBe(true);
    expect(existsSync(join(ROUTES, "feeds.changelog[.]xml.tsx"))).toBe(true);
    expect(existsSync(join(ROUTES, "api.public.v1.index.tsx"))).toBe(true);
  });

  it("keeps Compare at four repos, matching the compare route", () => {
    const src = readFileSync(join(ROUTES, "compare.tsx"), "utf8");
    expect(src).toMatch(/const KEYS = \["a", "b", "c", "d"\] as const/);
    expect(COMPARE_MAX).toBe(4);
    const home =
      readFileSync(join(ROOT, "src/routes/index.tsx"), "utf8") +
      readFileSync(join(ROOT, "src/components/landing-offers.tsx"), "utf8");
    expect(home).toMatch(/Compare up to four/);
    expect(home).not.toMatch(/Compare up to five/);
  });

  it("renders the tools as a compact two-column index with a 44px tap height", async () => {
    const { LandingTools } = await import("@/components/landing-tools");
    await mount(<LandingTools />);
    const nav = screen.getByRole("navigation", { name: "Public tools" });
    expect(nav.querySelector("ul")?.className).toMatch(/grid-cols-2/);
    for (const tool of LANDING_TOOLS) {
      const link = screen.getByRole("link", { name: tool.label });
      expect(link.getAttribute("href")).toBe(landingToolHref(tool));
      expect(link.className).toMatch(/min-h-11/);
    }
    expect(screen.queryByRole("link", { name: /community|rooms|admin/i })).toBeNull();
  });
});

describe("landing FAQ additions", { timeout: 20_000 }, () => {
  it("adds the fake-stars and advice questions to the home FAQ list", () => {
    const home =
      readFileSync(join(ROOT, "src/routes/index.tsx"), "utf8") +
      readFileSync(join(ROOT, "src/components/landing-offers.tsx"), "utf8");
    expect(home).toContain("LANDING_FAQ_FAKE");
    expect(home).toContain("LANDING_FAQ_ADVICE");
    expect(LANDING_FAQ_FAKE.q).toBe("How do you handle fake stars and malware lures?");
    expect(LANDING_FAQ_ADVICE.q).toBe("Is this investment or financial advice?");
    expect(LANDING_FAQ_FAKE.a).toMatch(/hidden|hide matching repos from lists/);
    expect(LANDING_FAQ_FAKE.a).toMatch(/not deleted/);
    expect(LANDING_FAQ_FAKE.a).toMatch(/star check samples recent stargazer activity/);
    expect(LANDING_FAQ_FAKE.a).toMatch(/not an audit/);
    expect(LANDING_FAQ_FAKE.a).toContain("<0>malware guard</0>");
    expect(LANDING_FAQ_FAKE.a).toContain("<1>star check</1>");
    expect(LANDING_FAQ_ADVICE.a).toMatch(/not tokens or companies/);
    expect(LANDING_FAQ_ADVICE.a).toContain("<0>Read the disclaimer</0>");
  });

  it("links the malware-guard, star-check and disclaimer pages from the new answers", async () => {
    const { LandingFaqAnswer } = await import("@/components/landing-tools");
    const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
      await import("@tanstack/react-router");
    const router = createRouter({
      routeTree: createRootRoute({
        component: () => (
          <>
            <LandingFaqAnswer q={LANDING_FAQ_FAKE.q} />
            <LandingFaqAnswer q={LANDING_FAQ_ADVICE.q} />
          </>
        ),
      }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole("link", { name: "malware guard" })).toHaveAttribute(
      "href",
      docsHref("malware-guard"),
    );
    expect(screen.getByRole("link", { name: "star check" })).toHaveAttribute(
      "href",
      docsHref("star-check"),
    );
    expect(screen.getByRole("link", { name: "Read the disclaimer" })).toHaveAttribute(
      "href",
      "/disclaimer",
    );
    expect(docsHref("malware-guard")).toBe("/docs/safety#malware-guard");
    expect(docsHref("star-check")).toBe("/docs/dossier#star-check");
  });
});

describe("landing claims", () => {
  it("drops unbacked lines and keeps the hero headline", () => {
    const home =
      readFileSync(join(ROOT, "src/routes/index.tsx"), "utf8") +
      readFileSync(join(ROOT, "src/components/landing-offers.tsx"), "utf8");
    expect(home).toContain("See the next breakout repo");
    expect(home).toContain("before everyone else.");
    expect(home).not.toContain("before they reach the trending lists");
    expect(home).not.toContain("zero noise");
    expect(home).toContain("really speeding up, not just already popular");
    expect(home).toContain("Measured signals, honest history, no hype.");
    expect(home).toContain("measured hourly from stars, forks and commits");
    expect(home).toContain("malware guard and basic safety checks: signals, not an audit");
    expect(home).toContain("Until then a ≈ estimate is shown.");
    expect(home).toContain("Measured windows only: an ≈ estimate adds 0.");
  });
});

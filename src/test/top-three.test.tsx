import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { RepoLike } from "@/lib/radar.queries";

const repo = (n: number, extra: Partial<RepoLike> = {}): RepoLike =>
  ({
    id: n,
    full_name: `o${n}/r${n}`,
    owner: `o${n}`,
    name: `r${n}`,
    avatar_url: null,
    description: `Repo ${n}`,
    language: "TypeScript",
    topics: [],
    license: "MIT",
    sector: "AI & Agents",
    stars: 1000 * n,
    forks: 10 * n,
    open_issues: 0,
    repo_created_at: "2026-12-01T00:00:00Z",
    pushed_at: "2026-12-22T00:00:00Z",
    fetched_at: "2026-12-22T16:00:00Z",
    v1h: 0,
    v24h: 5,
    v7d: 10,
    v1h_measured: true,
    v24h_measured: true,
    v7d_measured: true,
    gain_24h: 50,
    momentum: 100 - n,
    stars_per_day: 10,
    early_score: null,
    early_prev: null,
    early_days: 3,
    early_conf: null,
    flagged: false,
    spark: [1, 2, 3],
    ...extra,
  }) as RepoLike;

async function show(repos: RepoLike[]) {
  const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
    await import("@tanstack/react-router");
  const { TopThree } = await import("@/components/top-three");
  const rootRoute = createRootRoute({
    component: () => <TopThree repos={repos} readAt="2026-12-22T16:00:00Z" />,
  });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  return screen.findByRole("heading", { name: "Top 3 blips" });
}

// The first render imports the router, which is slow when the whole suite runs at once.
describe("Top 3 blips band", { timeout: 20_000 }, () => {
  it("keeps reading order 1, 2, 3 and shows the podium 2 · 1 · 3 only through CSS order, on every size", async () => {
    await show([repo(1), repo(2), repo(3), repo(4)]);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual([
      "o1/r1",
      "o2/r2",
      "o3/r3",
    ]);
    expect(items[0]?.className).toMatch(/(^| )order-2( |$)/);
    expect(items[1]?.className).toMatch(/(^| )order-1( |$)/);
    expect(items[2]?.className).toMatch(/(^| )order-3( |$)/);
  });

  it("has arrows and one dot per card, and never says No flags for a flagged repo", async () => {
    await show([repo(1), repo(2, { flagged: true })]);
    expect(screen.getByRole("button", { name: "Next repo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show #2" })).toBeInTheDocument();
    expect(screen.getAllByText("No flags")).toHaveLength(1);
  });

  it("puts the dots in screen order #2, #1, #3", async () => {
    await show([repo(1), repo(2), repo(3)]);
    const dots = screen.getAllByRole("button", { name: /^Show #/ });
    expect(dots.map((d) => d.getAttribute("aria-label"))).toEqual([
      "Show #2",
      "Show #1",
      "Show #3",
    ]);
  });

  it("renders nothing without repos", async () => {
    const { TopThree } = await import("@/components/top-three");
    const { container } = render(<TopThree repos={[]} readAt={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

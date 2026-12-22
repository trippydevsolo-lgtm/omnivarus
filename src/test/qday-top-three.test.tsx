import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { QdayTopRow } from "@/components/qday-top-three";

const row = (n: number, extra: Partial<QdayTopRow> = {}): QdayTopRow => ({
  repo: `o${n}/lib${n}`,
  language: "Go",
  kind: "crypto",
  score: 100 - n * 5,
  scannedAt: "2026-12-22T10:00:00Z",
  mlkem: true,
  mldsa: n !== 3,
  evidence: n === 1 ? "implemented" : "mentioned",
  curve: null,
  ...extra,
});

async function show(rows: QdayTopRow[]) {
  const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
    await import("@tanstack/react-router");
  const { QdayPodium } = await import("@/components/qday-top-three");
  const rootRoute = createRootRoute({ component: () => <QdayPodium rows={rows} /> });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  return screen.findAllByRole("article");
}

describe("Q-Day top 3 podium", { timeout: 20_000 }, () => {
  it("keeps reading order 1, 2, 3 with only the first three, and shows 2 · 1 · 3 through CSS order", async () => {
    const cards = await show([row(1), row(2), row(3), row(4)]);
    expect(cards).toHaveLength(3);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.className.match(/order-\d/)?.[0])).toEqual([
      "order-2",
      "order-1",
      "order-3",
    ]);
    expect(within(cards[0]!).getByRole("heading").textContent).toBe("o1/lib1");
  });

  it("shows score, standards and evidence on every card", async () => {
    const cards = await show([row(1), row(2), row(3)]);
    expect(within(cards[0]!).getByText("95")).toBeTruthy();
    expect(within(cards[0]!).getByText("ML-KEM + ML-DSA")).toBeTruthy();
    expect(within(cards[0]!).getByText("Implemented")).toBeTruthy();
    expect(within(cards[2]!).getByText("ML-KEM")).toBeTruthy();
    expect(within(cards[2]!).getByText("Mentioned")).toBeTruthy();
  });

  it("dots follow screen order #2, #1, #3", async () => {
    await show([row(1), row(2), row(3)]);
    const dots = screen.getAllByRole("button", { name: /^Show #/ });
    expect(dots.map((d) => d.getAttribute("aria-label"))).toEqual([
      "Show #2",
      "Show #1",
      "Show #3",
    ]);
  });

  it("renders nothing with no rows", async () => {
    const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
      await import("@tanstack/react-router");
    const { QdayPodium } = await import("@/components/qday-top-three");
    const router = createRouter({
      routeTree: createRootRoute({ component: () => <QdayPodium rows={[]} /> }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    const { container } = render(<RouterProvider router={router} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(container.querySelector("article")).toBeNull();
  });
});

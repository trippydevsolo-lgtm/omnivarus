import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { offlineView, uptimeDays, type StatusView } from "@/lib/status";

const now = new Date("2026-12-22T20:00:00Z");
const connected: StatusView = {
  connected: true,
  overall: "up",
  components: [
    { id: "site", health: "ok", at: now.toISOString() },
    { id: "data", health: "slow", at: "2026-12-22T16:30:00Z" },
    { id: "github", health: "ok", at: now.toISOString(), headroom: 66 },
  ],
  days: uptimeDays({ "11334441": [[Date.parse("2026-12-21T00:00:00Z"), { success: 288 }]] }, now),
  response: { p50: 2310, p95: 4331, checks: 3, recent: [4331, 2310, 3162] },
  uptime: { "24h": 100, "7d": 99.9, "30d": null },
  errorsByDay: [{ day: "2026-12-22", count: 2 }],
  checkedAt: now.toISOString(),
};

async function show(view: StatusView) {
  const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
    await import("@tanstack/react-router");
  const { Board } = await import("@/routes/status");
  const qc = new QueryClient();
  qc.setQueryData(["site", "status"], { on: false, message: "" });
  const rootRoute = createRootRoute({ component: () => <Board view={view} /> });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: /Parts of Omnivarus/ });
}

describe("status board", () => {
  it("shows parts, 90 day bars with no-data days and answer times", async () => {
    await show(connected);
    expect(screen.getByText("Running late")).toBeTruthy();
    expect(screen.getByText(/66% left/)).toBeTruthy();
    expect(screen.getByText(/4 h ago/)).toBeTruthy();
    expect(screen.getByLabelText("Daily uptime").children).toHaveLength(90);
    expect(screen.getByText("1 days measured")).toBeTruthy();
    expect(screen.getByText("2026-12-20: no data")).toBeTruthy();
    expect(screen.getAllByText("2.3s").length).toBeGreaterThan(0);
    expect(screen.getAllByText("4.3s").length).toBeGreaterThan(0);
  });

  it("still lists our own jobs when Sentry isn't connected", async () => {
    await show({
      ...offlineView(now),
      components: [{ id: "scans", health: "ok", at: "2026-12-22T19:29:00Z" }],
    });
    expect(screen.getByText(/isn't connected right now/)).toBeTruthy();
    expect(screen.getByText("Q-Day scans")).toBeTruthy();
    expect(screen.queryByLabelText("Daily uptime")).toBeNull();
  });
});

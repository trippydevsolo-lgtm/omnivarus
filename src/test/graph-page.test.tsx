import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { graphPositions, peopleOnly } from "@/lib/builders";

const raw = {
  builders: [
    { login: "claude", repos: 3, commits: 20, followers: null },
    { login: "ana", repos: 2, commits: 12, followers: 40 },
    { login: "ben", repos: 2, commits: 5, followers: null },
    { login: "acme", repos: 1, commits: 0, followers: null },
  ],
  repos: [
    { id: 1, full_name: "ana/tool", owner: "ana", name: "tool", sector: "DevTools", stars: 1200 },
    {
      id: 2,
      full_name: "ben/agent",
      owner: "ben",
      name: "agent",
      sector: "Coding Agents",
      stars: 90,
    },
    {
      id: 3,
      full_name: "acme/obs",
      owner: "acme",
      name: "obs",
      sector: "Observability",
      stars: 40000,
    },
  ],
  links: [
    { login: "claude", repo_id: 1, commits: 8 },
    { login: "claude", repo_id: 2, commits: 8 },
    { login: "claude", repo_id: 3, commits: 4 },
    { login: "ana", repo_id: 1, commits: 10 },
    { login: "ana", repo_id: 2, commits: 2 },
    { login: "ben", repo_id: 2, commits: 5 },
    { login: "ben", repo_id: 3, commits: 0 },
    { login: "acme", repo_id: 3, commits: 0 },
  ],
};

async function show() {
  const g = peopleOnly(raw);
  const data = { ...g, pos: graphPositions(g) };
  const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
    await import("@tanstack/react-router");
  const { GraphView } = await import("@/routes/graph");
  const rootRoute = createRootRoute({ component: () => <GraphView data={data} /> });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Builder graph" });
}

// The first render imports the whole route, which can be slow on a busy machine.
describe("builder graph page", { timeout: 30_000 }, () => {
  afterEach(cleanup);

  it("leaves out AI co-author tags and says so", async () => {
    await show();
    expect(screen.queryByRole("button", { name: /Builder claude/ })).toBeNull();
    expect(
      screen.getByText(/Left out 1 AI co-author tags and bot accounts \(claude\)/),
    ).toBeTruthy();
  });

  it("opens a details panel on tap, and clears it on a second tap", async () => {
    await show();
    const node = screen.getByRole("button", { name: /Builder ana, 2 repositories/ });
    fireEvent.click(node);
    const panel = screen.getByRole("complementary", { name: "Selected node" });
    expect(within(panel).getByRole("heading", { name: "ana" })).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "Open builder page" })).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "ben/agent" })).toBeTruthy();
    expect(node.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(node);
    expect(within(panel).queryByRole("heading")).toBeNull();
  });

  it("selects a node with the keyboard", async () => {
    await show();
    fireEvent.keyDown(screen.getByRole("button", { name: /Repository acme\/obs/ }), {
      key: "Enter",
    });
    const panel = screen.getByRole("complementary", { name: "Selected node" });
    expect(within(panel).getByText(/Observability · 40,000 ★/)).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "Open dossier" })).toBeTruthy();
  });

  it("finds a repo by search and says when something isn't on the map", async () => {
    await show();
    const box = screen.getByLabelText("Find a builder or repo");
    fireEvent.change(box, { target: { value: "ben/agent" } });
    fireEvent.submit(box.closest("form")!);
    expect(
      within(screen.getByRole("complementary", { name: "Selected node" })).getByRole("heading", {
        name: "ben/agent",
      }),
    ).toBeTruthy();
    fireEvent.change(box, { target: { value: "nobody-here" } });
    fireEvent.submit(box.closest("form")!);
    expect(screen.getByRole("status").textContent).toMatch(/Not on this map/);
  });

  it("keeps only one sector's repos and their builders", async () => {
    await show();
    fireEvent.change(screen.getByRole("combobox", { name: "Sector" }), {
      target: { value: "Observability" },
    });
    expect(screen.getByRole("button", { name: /Repository acme\/obs/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Repository ana\/tool/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Builder ana,/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Builder acme,/ })).toBeTruthy();
  });

  it("draws owner accounts with no commits hollow", async () => {
    await show();
    const acme = screen.getByRole("button", { name: /Builder acme,/ });
    expect(acme.querySelectorAll("circle")[1]!.getAttribute("class")).toMatch(/fill-background/);
  });
});

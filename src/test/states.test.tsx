import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { StateBox } from "@/components/kit";
import { RoutePending } from "@/components/route-states";

describe("Shared page states", () => {
  it("error box with onRetry shows a Try again button that calls it", () => {
    const retry = vi.fn();
    render(
      <StateBox kind="error" onRetry={retry}>
        Posts couldn't load.
      </StateBox>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Posts couldn't load.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("error box without onRetry has no button", () => {
    render(<StateBox kind="error">Nope.</StateBox>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("loading states are announced politely", () => {
    render(<StateBox kind="loading">Tuning in…</StateBox>);
    expect(screen.getByRole("status")).toHaveTextContent("Tuning in…");
    render(<RoutePending />);
    expect(screen.getByText("Loading page")).toBeInTheDocument();
  });
});

describe("RouteError", () => {
  it("shows the message, Try again, Go home and Known limits, and retries the loader", async () => {
    const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
      await import("@tanstack/react-router");
    const { RouteError } = await import("@/components/route-states");
    let calls = 0;
    const rootRoute = createRootRoute({
      loader: () => {
        calls += 1;
        if (calls === 1) throw new Error("boom");
        return null;
      },
      component: () => <p>Loaded fine</p>,
      errorComponent: ({ reset }) => (
        <RouteError reset={reset}>The screener could not load.</RouteError>
      ),
    });
    const router = createRouter({
      routeTree: rootRoute,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The screener could not load.");
    expect(screen.getByRole("link", { name: "Go home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Known limits" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Loaded fine")).toBeInTheDocument();
  });
});

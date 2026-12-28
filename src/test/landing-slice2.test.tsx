import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import type { CallRow } from "@/components/call-receipt";
import { latestCalled } from "@/lib/landing-called";
import { landingSafeChecks } from "@/lib/landing-safe";

const NOW = Date.parse("2026-12-27T12:00:00Z");

const call = (id: number, extra: Partial<CallRow> = {}): CallRow => ({
  id,
  full_name: `owner/repo${id}`,
  called_at: `2026-12-${String(10 + id).padStart(2, "0")}T11:00:00Z`,
  score: 80,
  stars_at_call: 1000,
  stars_7d: null,
  stars_30d: null,
  stars_now: 1010,
  ...extra,
});

async function mount(node: ReactNode) {
  const { createMemoryHistory, createRootRoute, createRouter, RouterProvider } =
    await import("@tanstack/react-router");
  const router = createRouter({
    routeTree: createRootRoute({ component: () => node }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  const view = render(<RouterProvider router={router} />);
  await screen.findAllByText(/Called it|Is it safe/);
  return view;
}

afterEach(cleanup);

describe("landing Called it numbers", () => {
  it("numbers the latest three from the full newest-first list", () => {
    const calls = [call(5), call(4), call(3), call(2), call(1)];
    expect(latestCalled(calls).map((r) => [r.n, r.c.id])).toEqual([
      [5, 5],
      [4, 4],
      [3, 3],
    ]);
  });
});

describe("landing Called it states", { timeout: 20_000 }, () => {
  const record = { calls: 5, checked7: 2, hits7: 1, checked30: 0, hits30: 0 };

  it("shows the warm-up text when no Call has been logged", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView
        record={{ calls: 0, checked7: 0, hits7: 0, checked30: 0, hits30: 0 }}
        warmupOver={false}
        firstCall="28 Dec"
        calls={[]}
      />,
    );
    expect(screen.getAllByText("First call possible 28 Dec").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Track record →" })).toHaveAttribute("href", "/calls");
  });

  it("shows Due with the date while a Call is ungraded", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView
        record={record}
        warmupOver
        firstCall={null}
        calls={[call(1, { called_at: "2026-12-21T11:41:12Z" })]}
      />,
    );
    expect(screen.getByText(/Due/)).toHaveTextContent("28 Dec");
    expect(screen.getByRole("link", { name: "#1" })).toHaveAttribute("href", "/calls/1");
  });

  it("shows a hit and a miss with equal weight, and a gone repo as a miss", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    const { container } = await mount(
      <CalledItView
        record={record}
        warmupOver
        firstCall={null}
        calls={[
          call(3, {
            stars_7d: 1200,
            checked_7d_at: "2026-12-28T00:00:00Z",
          }),
          call(2, {
            stars_7d: 1010,
            checked_7d_at: "2026-12-28T00:00:00Z",
          }),
          call(1, {
            stars_7d: null,
            stars_now: null,
            checked_7d_at: "2026-12-28T00:00:00Z",
          }),
        ]}
      />,
    );
    expect(screen.getByText("Hit")).toBeInTheDocument();
    expect(screen.getAllByText("Miss")).toHaveLength(2);
    expect(screen.getByText("Repo gone")).toBeInTheDocument();
    const miss = screen.getAllByText("Miss")[0]!;
    expect(miss.className).not.toMatch(/muted|opacity-/);
    expect(container.querySelector(".opacity-50")).toBeNull();
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[1]!).getByText("Miss").className).toBe(
      within(rows[0]!)
        .getByText("Hit")
        .className.replace("border-signal text-signal", "border-destructive text-destructive"),
    );
  });

  it("hides the rows on a query error and keeps the track-record link", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView record={record} warmupOver firstCall={null} calls={[call(1)]} error />,
    );
    expect(screen.queryByRole("link", { name: "#1" })).toBeNull();
    expect(screen.queryByText("owner/repo1")).toBeNull();
    expect(screen.getByRole("link", { name: "Track record →" })).toHaveAttribute("href", "/calls");
    expect(screen.getByRole("link", { name: "How calls work" })).toHaveAttribute(
      "href",
      "/calls/method",
    );
  });
});

describe("landing safety checklist", { timeout: 20_000 }, () => {
  it("uses stored row fields and marks unloaded details as Not checked", () => {
    const checks = landingSafeChecks(
      { flagged: false, license: "MIT", pushed_at: "2026-12-20T00:00:00Z" },
      NOW,
    );
    expect(checks.map((c) => c.id)).toEqual(["guard", "policy", "license", "updates", "push"]);
    expect(checks.find((c) => c.id === "guard")?.state).toBe("none");
    expect(checks.find((c) => c.id === "license")?.state).toBe("found");
    expect(checks.find((c) => c.id === "policy")?.state).toBe("unknown");
    expect(checks.find((c) => c.id === "updates")?.state).toBe("unknown");
    expect(checks.find((c) => c.id === "push")?.state).toBe("found");
    expect(checks.some((c) => /scorecard|star check/i.test(c.label))).toBe(false);
  });

  it("treats a stored flag as Found and never words Not found as safe", () => {
    const flagged = landingSafeChecks({ flagged: true, license: null, pushed_at: null }, NOW);
    expect(flagged.find((c) => c.id === "guard")).toMatchObject({
      state: "found",
      note: "A stored flag means look closer.",
    });
    const clean = landingSafeChecks(
      { flagged: false, license: null, pushed_at: "2026-01-01T00:00:00Z" },
      NOW,
    );
    expect(clean.find((c) => c.id === "guard")?.note).toMatch(/not a guarantee/);
    expect(clean.find((c) => c.id === "license")?.state).toBe("none");
    expect(clean.find((c) => c.id === "push")?.state).toBe("none");
    for (const c of clean) {
      expect(c.note.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });

  it("shows Found, Not found and Not checked, and the warming state without a third repo", async () => {
    const { SafeChecklist } = await import("@/components/landing-safe");
    const { unmount } = await mount(
      <SafeChecklist
        repo={{
          owner: "acme",
          name: "widget",
          flagged: false,
          license: "MIT",
          pushed_at: "2026-12-20T00:00:00Z",
        }}
        now={NOW}
      />,
    );
    expect(screen.getByRole("heading", { name: "Is it safe?" })).toBeInTheDocument();
    expect(
      screen.getByText("We can't promise. Here's what we checked, and what we didn't."),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Found").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Not found").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Not checked").length).toBeGreaterThan(0);
    expect(screen.queryByText(/safe to use/i)).toBeNull();
    expect(
      screen.getByText(
        "What we don't check: no code execution, no smart-contract audits, no runtime behaviour.",
      ),
    ).toBeInTheDocument();
    unmount();
    await mount(<SafeChecklist repo={null} />);
    expect(screen.getByText(/third repo appears here/i)).toBeInTheDocument();
  });
});

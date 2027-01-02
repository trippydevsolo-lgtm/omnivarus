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

  it("shows an open Call against its hit line with its due date", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView
        record={record}
        warmupOver
        firstCall={null}
        calls={[call(1, { called_at: "2026-12-21T11:41:12Z", stars_now: 1050 })]}
      />,
    );
    const card = screen.getByTestId("open-call");
    expect(within(card).getByText("Call #1 · Open")).toBeInTheDocument();
    expect(within(card).getByText("of 1,100 stars")).toBeInTheDocument();
    expect(within(card).getByText("50%")).toBeInTheDocument();
    expect(within(card).getByText(/^Due/)).toHaveTextContent("28 Dec");
    expect(
      within(card).getByRole("link", { name: "Open the receipt for Call #1" }),
    ).toHaveAttribute("href", "/calls/1");
  });

  it("says a Call above its line is not a grade yet", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView
        record={record}
        warmupOver
        firstCall={null}
        calls={[call(1, { called_at: "2026-12-21T11:41:12Z", stars_now: 1200 })]}
      />,
    );
    expect(screen.getByText(/Above the hit line. Not a grade yet/)).toBeInTheDocument();
    expect(screen.queryByText("Call #1 · Hit")).toBeNull();
  });

  it("shows a hit and a miss with equal weight, and a gone repo as a miss", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    const { container } = await mount(
      <CalledItView
        record={record}
        warmupOver
        firstCall={null}
        calls={[
          call(3, { stars_7d: 1200, checked_7d_at: "2026-12-28T00:00:00Z" }),
          call(2, { stars_7d: 1010, checked_7d_at: "2026-12-28T00:00:00Z" }),
          call(1, { stars_7d: null, stars_now: null, checked_7d_at: "2026-12-28T00:00:00Z" }),
        ]}
      />,
    );
    const cards = screen.getAllByTestId("graded-call");
    expect(cards).toHaveLength(3);
    expect(within(cards[0]!).getByText("Call #3 · Hit")).toBeInTheDocument();
    expect(within(cards[1]!).getByText("Call #2 · Miss")).toBeInTheDocument();
    expect(within(cards[2]!).getByText("Call #1 · Miss")).toBeInTheDocument();
    expect(screen.getByText("Repo gone")).toBeInTheDocument();
    const tabs = container.querySelectorAll('[data-testid="graded-call"] .card-tab');
    expect([...tabs].map((t) => t.getAttribute("data-tone"))).toEqual(["signal", "miss", "miss"]);
    expect(tabs[0]!.className).toBe(tabs[1]!.className);
    expect(container.querySelector(".opacity-50")).toBeNull();
    expect(screen.queryByTestId("open-call")).toBeNull();
  });

  it("says when the first 30-day grade lands instead of Warming up", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView
        record={record}
        warmupOver
        firstCall={null}
        calls={[
          call(2, { called_at: "2026-12-25T00:00:00Z" }),
          call(1, { called_at: "2026-12-21T11:41:12Z" }),
        ]}
      />,
    );
    expect(screen.getByText("First 30-day grade 20 Jan 2027")).toBeInTheDocument();
  });

  it("hides the rows on a query error and keeps the track-record link", async () => {
    const { CalledItView } = await import("@/components/landing-called");
    await mount(
      <CalledItView record={record} warmupOver firstCall={null} calls={[call(1)]} error />,
    );
    expect(screen.queryByRole("link", { name: "Open the receipt for Call #1" })).toBeNull();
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

  it("shows Found, No flags and Not checked, and the warming state without a third repo", async () => {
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
    // The malware guard names its own result; "Not found" there read as if there were no guard.
    expect(screen.getByText("No flags")).toBeInTheDocument();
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

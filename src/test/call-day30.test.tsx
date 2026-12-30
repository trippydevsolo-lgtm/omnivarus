// Day-30 progress on Calls: after the 7-day grade, progress runs on toward +25% from the same start
// point, and a call under its line says "Behind target" as plainly as one past it says it got there.
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a className={className}>{children}</a>
  ),
}));

import { CalledRow } from "@/components/already-called";
import { Receipt, type CallRow } from "@/components/call-receipt";
import { HIT_30D, HIT_7D, nextGrade } from "@/lib/early";

const DAY = 86_400_000;
const AT = 1000;
const base = (over: Partial<CallRow> = {}): CallRow => ({
  id: 1,
  full_name: "acme/rocket",
  called_at: new Date(Date.now() - 10 * DAY).toISOString(),
  score: 74,
  stars_at_call: AT,
  stars_7d: null,
  stars_30d: null,
  checked_7d_at: null,
  checked_30d_at: null,
  stars_now: null,
  ...over,
});
const graded7 = (stars7: number, now: number) =>
  base({ stars_7d: stars7, checked_7d_at: new Date().toISOString(), stars_now: now });

describe("nextGrade", () => {
  it("is the 7-day grade first, then the 30-day one, then nothing", () => {
    const c = base();
    expect(nextGrade(c)).toMatchObject({ days: 7, needed: HIT_7D });
    expect(nextGrade(graded7(1200, 1200))).toMatchObject({ days: 30, needed: HIT_30D });
    expect(
      nextGrade({
        ...graded7(1200, 1300),
        stars_30d: 1300,
        checked_30d_at: "2027-01-20T00:00:00Z",
      }),
    ).toBeNull();
  });

  it("keeps the same start point: a 7-day hit doesn't settle day 30", () => {
    // +20% is a 7-day hit, but only 80% of the way to +25% at day 30.
    const c = graded7(1200, 1200);
    expect(nextGrade(c)?.days).toBe(30);
  });

  it("treats a 7-day miss or a gone repo as graded and moves on to day 30", () => {
    expect(nextGrade(graded7(1050, 1050))?.days).toBe(30);
    expect(nextGrade(base({ checked_7d_at: "2026-12-28T00:00:00Z" }))?.days).toBe(30);
  });
});

describe("Receipt", () => {
  it("after a 7-day hit shows progress to the 30-day target, and Behind target when under it", () => {
    render(<Receipt c={graded7(1200, 1200)} n={1} />);
    expect(screen.getByText("Toward the 30-day target (+25%)")).toBeInTheDocument();
    expect(screen.getByText("Behind target")).toBeInTheDocument();
    expect(screen.getByText("Hit")).toBeInTheDocument(); // the 7-day grade still stands
    expect(screen.getByText("80%")).toBeInTheDocument();
  });

  it("says Above target past +25%, still not a hit for day 30", () => {
    render(<Receipt c={graded7(1150, 1300)} n={1} />);
    expect(screen.getAllByText("Above target · not graded yet").length).toBeGreaterThan(0);
    expect(screen.getByText(/This is progress, not a hit/)).toBeInTheDocument();
    expect(screen.getByText(/Due/)).toBeInTheDocument(); // day 30 still due
  });

  it("before the 7-day grade, measures against +10%", () => {
    render(
      <Receipt
        c={base({ called_at: new Date(Date.now() - 2 * DAY).toISOString(), stars_now: 1050 })}
        n={1}
      />,
    );
    expect(screen.getByText("Toward the 7-day target (+10%)")).toBeInTheDocument();
    expect(screen.getByText("Behind target")).toBeInTheDocument();
  });

  it("shows no progress once both grades are in", () => {
    render(
      <Receipt
        c={{ ...graded7(1200, 1300), stars_30d: 1300, checked_30d_at: new Date().toISOString() }}
        n={1}
      />,
    );
    expect(screen.queryByTestId("call-progress")).toBeNull();
    expect(screen.queryByText("Behind target")).toBeNull();
  });
});

describe("Already called row", () => {
  it("keeps the 7-day result and shows day-30 progress beside it", () => {
    render(<CalledRow c={graded7(1050, 1100)} n={2} now={Date.now()} />);
    expect(screen.getByText("Miss")).toBeInTheDocument();
    expect(screen.getByText("Behind target")).toBeInTheDocument();
    expect(screen.getByText(/40% toward \+25%/)).toBeInTheDocument();
  });
});

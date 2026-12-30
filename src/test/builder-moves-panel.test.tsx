import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...p }: { children: React.ReactNode }) => <a {...p}>{children}</a>,
}));

import { BuilderMoves } from "@/components/builder-moves";
import { builderMoves } from "@/lib/builder-moves";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const repo = (n: string) => ({ full_name: `a/${n}`, owner: "a", name: n, sector: "DevTools" });

describe("BuilderMoves panel", () => {
  it("shows counts, a tag per move and the first commit only for joined", () => {
    const m = builderMoves(
      [
        { move: "started", moved_at: ago(1), first_commit_at: ago(2), repo: repo("fresh") },
        { move: "joined", moved_at: ago(3), first_commit_at: ago(6), repo: repo("older") },
      ],
      NOW,
    );
    render(<BuilderMoves moves={m} />);
    expect(screen.getByTestId("builder-moves").textContent).toContain("Seen in the last 30 days2");
    expect(screen.getByText("a/fresh")).toBeTruthy();
    expect(screen.getAllByText(/· first commit/)).toHaveLength(1);
  });

  it("folds long lists and renders nothing without moves", () => {
    const rows = Array.from({ length: 11 }, (_, i) => ({
      move: "started" as const,
      moved_at: ago(i),
      first_commit_at: null,
      repo: repo(`r${i}`),
    }));
    const { container, rerender } = render(<BuilderMoves moves={builderMoves(rows, NOW)} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    expect(container.textContent).toContain("3 older moves not listed.");
    rerender(<BuilderMoves moves={null} />);
    expect(container.innerHTML).toBe("");
  });
});

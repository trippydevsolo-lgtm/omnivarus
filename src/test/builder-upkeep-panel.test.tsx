import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BuilderUpkeep } from "@/components/builder-upkeep";
import { builderUpkeep } from "@/lib/builder-upkeep";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("BuilderUpkeep panel", () => {
  it("shows the push counts out of repos with a known date, archived tags and ages", () => {
    const u = builderUpkeep(
      [
        { full_name: "a/today", pushed_at: ago(0) },
        { full_name: "a/week", pushed_at: ago(7) },
        { full_name: "a/old", pushed_at: ago(200), archived: true },
        { full_name: "a/none", pushed_at: null },
      ],
      NOW,
    );
    render(<BuilderUpkeep upkeep={u} />);
    const figures = screen.getByTestId("builder-upkeep");
    expect(figures.textContent).toContain("2 of 3");
    expect(screen.getByText("Pushed today")).toBeTruthy();
    expect(screen.getByText(/^7 days ago · /)).toBeTruthy();
    expect(screen.getByText("No push date")).toBeTruthy();
    expect(screen.getAllByText("Archived").length).toBe(2); // figure label + tag
  });

  it("folds a long list into a count and renders nothing without repos", () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      full_name: `a/r${i}`,
      pushed_at: ago(i),
    }));
    const { container, rerender } = render(<BuilderUpkeep upkeep={builderUpkeep(many, NOW)} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    expect(container.textContent).toContain("3 more repos");
    rerender(<BuilderUpkeep upkeep={null} />);
    expect(container.innerHTML).toBe("");
  });
});

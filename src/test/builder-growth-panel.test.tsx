import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BuilderGrowth } from "@/components/builder-growth";
import { builderGrowth } from "@/lib/builder-growth";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const day = (d: number, stars: number) => ({
  repo_id: 1,
  taken_at: `2026-12-${String(d).padStart(2, "0")}T20:00:00Z`,
  stars,
});

describe("BuilderGrowth panel", () => {
  it("shows the week's total, a bar per day and dashed days with no reading", () => {
    const g = builderGrowth([day(23, 100), day(24, 110), day(25, 130), day(26, 1130)], NOW);
    render(<BuilderGrowth growth={g} />);
    const panel = screen.getByTestId("builder-growth");
    expect(panel.textContent).toContain("+1,030");
    expect(panel.textContent).toContain("3 of 7 days");
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByLabelText(/stars gained: 1,000/)).toBeTruthy();
    expect(screen.getByLabelText("Today: no reading")).toBeTruthy();
  });

  it("renders nothing with too few days or when the readings failed", () => {
    const { container, rerender } = render(
      <BuilderGrowth growth={builderGrowth([day(28, 1), day(29, 2)], NOW)} />,
    );
    expect(container.innerHTML).toBe("");
    rerender(<BuilderGrowth growth={null} />);
    expect(container.innerHTML).toBe("");
  });
});

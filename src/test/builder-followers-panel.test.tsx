import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BuilderFollowers } from "@/components/builder-followers";
import { builderFollowers } from "@/lib/builder-followers";

describe("BuilderFollowers panel", () => {
  it("shows the change, newest reading first and the first reading tag", () => {
    const h = builderFollowers([
      { day: "2026-12-14", followers: 1000 },
      { day: "2026-12-20", followers: 1100 },
      { day: "2026-12-30", followers: 1050 },
    ]);
    render(<BuilderFollowers history={h} />);
    expect(screen.getByTestId("builder-followers").textContent).toContain("+50");
    expect(screen.getByTestId("builder-followers").textContent).toContain("+5.0%");
    const items = screen.getAllByRole("listitem");
    expect(items[0]!.textContent).toContain("−50");
    expect(items[2]!.textContent).toContain("First reading");
  });

  it("renders nothing without enough readings", () => {
    const { container } = render(<BuilderFollowers history={null} />);
    expect(container.innerHTML).toBe("");
  });
});

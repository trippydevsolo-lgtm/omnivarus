// Explanations that used to be mouse-only title attributes open on tap and keyboard too.
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { TapTip } from "@/components/kit";

describe("TapTip", () => {
  it("is a button that opens its note when pressed", () => {
    render(<TapTip note="Not measured yet">—</TapTip>);
    const trigger = screen.getByRole("button", { name: "—" });
    expect(trigger).not.toHaveAttribute("title");
    expect(screen.queryByText("Not measured yet")).toBeNull();
    fireEvent.click(trigger);
    expect(screen.getByText("Not measured yet")).toBeInTheDocument();
  });

  it("replaced the explanatory hover-only titles", () => {
    const files = [
      "src/components/repo-bits.tsx",
      "src/components/sector-intel-table.tsx",
      "src/routes/calls.tsx",
      "src/components/builder-portfolio.tsx",
    ];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src).toContain("TapTip");
      expect(src).not.toMatch(/title=\{\s*(measured|s\.medianState|p >= 1)/);
      expect(src).not.toContain('title={tr("Not measured yet")}');
    }
  });
});

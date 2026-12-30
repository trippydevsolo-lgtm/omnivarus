import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { BuilderLicences } from "@/components/builder-licences";
import { builderLicences } from "@/lib/builder-licences";

describe("BuilderLicences panel", () => {
  it("lists tiers with counts, ids and folds long repo lists", () => {
    const repos = Array.from({ length: 8 }, (_, i) => ({ full_name: `a/r${i}`, license: "MIT" }));
    repos.push({ full_name: "a/gpl", license: "GPL-3.0" });
    render(<BuilderLicences licences={builderLicences(repos)} />);
    const text = screen.getByTestId("builder-licences").textContent ?? "";
    expect(text).toContain("Permissive");
    expect(text).toContain("8 of 9");
    expect(text).toContain("MIT ×8");
    expect(text).toContain("+2 more");
    expect(text).toContain("Strong copyleft");
  });

  it("renders nothing for a single repo", () => {
    const { container } = render(
      <BuilderLicences licences={builderLicences([{ full_name: "a/x", license: "MIT" }])} />,
    );
    expect(container.innerHTML).toBe("");
  });
});

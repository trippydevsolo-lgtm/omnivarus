import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { BuilderCommitters } from "@/components/builder-committers";
import { builderCommitters } from "@/lib/builder-committers";

describe("BuilderCommitters panel", () => {
  it("shows people, owner share, top committers and the left-out tools", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      repo_id: 1,
      login: `p${i}`,
      commits: 1,
    }));
    rows.push({ repo_id: 1, login: "me", commits: 10 }, { repo_id: 2, login: "me", commits: 10 });
    rows.push({ repo_id: 1, login: "claude", commits: 5 });
    render(<BuilderCommitters committers={builderCommitters(rows, "me")} />);
    const figs = screen.getByTestId("builder-committers").textContent ?? "";
    expect(figs).toContain("People committing11");
    expect(figs).toContain("By the owner67%");
    expect(screen.getByText("Owner")).toBeTruthy();
    expect(screen.getByText(/3 more people not listed\./).textContent).toContain(
      "Bots and AI co-author tags left out: 1",
    );
  });

  it("renders nothing without people", () => {
    const { container } = render(<BuilderCommitters committers={null} />);
    expect(container.innerHTML).toBe("");
  });
});

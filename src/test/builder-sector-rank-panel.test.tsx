import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { BuilderSectorRank } from "@/components/builder-sector-rank";

describe("BuilderSectorRank panel", () => {
  it("shows both ranks", () => {
    render(
      <BuilderSectorRank
        rank={{
          sector: "DevTools",
          repos: 2,
          builders: 40,
          stars: { rank: 3, value: 1200 },
          gain: { rank: 1, of: 25, value: 90 },
        }}
      />,
    );
    const t = screen.getByTestId("builder-sector-rank").textContent ?? "";
    expect(t).toContain("#3 of 40");
    expect(t).toContain("#1 of 25");
    expect(screen.getByText("2 of their repos are here")).toBeTruthy();
  });

  it("says when there is no measured reading, and hides without a rank", () => {
    const { container, rerender } = render(
      <BuilderSectorRank
        rank={{ sector: "AI", repos: 1, builders: 5, stars: { rank: 5, value: 3 }, gain: null }}
      />,
    );
    expect(container.textContent).toContain("No measured 7-day reading yet");
    rerender(<BuilderSectorRank rank={null} />);
    expect(container.innerHTML).toBe("");
  });
});

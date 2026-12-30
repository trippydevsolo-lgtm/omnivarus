import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/lib/radar.functions", () => ({
  searchOwners: vi.fn(async () => [
    { login: "anomalyco", repos: 3, stars: 12000 },
    { login: "anomaly-labs", repos: 1, stars: 40 },
  ]),
}));

import { OwnerMatches } from "@/components/owner-matches";

const wrap = (ui: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("OwnerMatches", () => {
  it("lists matching builders with repo counts", async () => {
    wrap(<OwnerMatches q="anomaly" />);
    expect(await screen.findByText("@anomalyco")).toBeTruthy();
    expect(screen.getByText(/1 repo\b/)).toBeTruthy();
    expect(screen.getByText(/3 repos/)).toBeTruthy();
  });
  it("shows nothing for text that can't be a login", () => {
    const { container } = wrap(<OwnerMatches q="rust game engine" />);
    expect(container.innerHTML).toBe("");
  });
});

describe("OwnerMatches on the Builders page", () => {
  it("asks for more letters when the text can't be a login", () => {
    wrap(<OwnerMatches q="a" sayNone />);
    expect(screen.getByRole("status").textContent).toContain("at least 2 letters");
  });
  it("says which characters a login can have", () => {
    wrap(<OwnerMatches q="<b>x</b>" sayNone />);
    expect(screen.getByRole("status").textContent).toContain("letters, numbers and hyphens");
  });
  it("says a login is at most 39 characters", () => {
    wrap(<OwnerMatches q={"x".repeat(80)} sayNone />);
    expect(screen.getByRole("status").textContent).toContain("at most 39");
  });
});

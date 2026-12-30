import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
  }: {
    to: string;
    params: Record<string, string>;
    children: ReactNode;
  }) => <a href={to.replace(/\$(\w+)/g, (_, k: string) => params[k] ?? "")}>{children}</a>,
}));

import { BuilderCalls } from "@/components/builder-calls";
const withRouter = (x: ReactNode) => x;

describe("BuilderCalls panel", () => {
  it("lists each Call with its receipt link and grade or target state", async () => {
    render(
      withRouter(
        <BuilderCalls
          calls={[
            {
              n: 5,
              full_name: "anomalyco/blood",
              called_at: "2026-12-24T00:25:06Z",
              latest: null,
              grade: null,
              aboveTarget: true,
              nextDue: Date.parse("2026-12-31T00:25:06Z"),
            },
            {
              n: 1,
              full_name: "anomalyco/old",
              called_at: "2026-12-21T11:41:00Z",
              latest: 7,
              grade: "miss",
              aboveTarget: null,
              nextDue: Date.parse("2027-01-20T11:41:00Z"),
            },
          ]}
        />,
      ),
    );
    expect((await screen.findByText("Call #5")).getAttribute("href")).toBe("/calls/5");
    expect(screen.getByText("Above target · not graded yet")).toBeTruthy();
    expect(screen.getByText("7-day grade due 31 Dec 2026")).toBeTruthy();
    expect(screen.getByText("Miss")).toBeTruthy();
    expect(screen.getByText("30-day grade due 20 Jan 2027")).toBeTruthy();
  });

  it("renders nothing with no Calls", () => {
    const { container } = render(withRouter(<BuilderCalls calls={[]} />));
    expect(container.querySelector("[data-testid=builder-calls]")).toBeNull();
  });
});

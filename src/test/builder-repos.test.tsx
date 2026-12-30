// Builder profiles list each tracked repo once: new ones are tagged in the same list, not repeated.
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/repo-bits", () => ({
  RepoLine: ({
    repo,
    rank,
    tag,
  }: {
    repo: { full_name: string };
    rank: number;
    tag?: ReactNode;
  }) => (
    <div data-testid="row">
      {rank} {repo.full_name} {tag}
    </div>
  ),
}));

import { BuilderRepoList, isNewRepo } from "@/components/builder-repos";
import type { RepoLike } from "@/lib/radar.queries";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-30T12:00:00Z");
const repo = (id: number, ageDays: number) =>
  ({
    id,
    full_name: `acme/r${id}`,
    owner: "acme",
    name: `r${id}`,
    repo_created_at: new Date(NOW - ageDays * DAY).toISOString(),
  }) as unknown as RepoLike & { id: number; repo_created_at: string };

describe("isNewRepo", () => {
  it("is true for repos created in the last 90 days only", () => {
    expect(isNewRepo(new Date(NOW - 89 * DAY).toISOString(), NOW)).toBe(true);
    expect(isNewRepo(new Date(NOW - 91 * DAY).toISOString(), NOW)).toBe(false);
    expect(isNewRepo(null, NOW)).toBe(false);
    expect(isNewRepo("not a date", NOW)).toBe(false);
  });
});

describe("BuilderRepoList", () => {
  it("lists every repo once and tags the new ones", () => {
    render(<BuilderRepoList repos={[repo(1, 10), repo(2, 400), repo(3, 30)]} now={NOW} />);
    const rows = screen.getAllByTestId("row");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByText("New repo")).toBeTruthy();
    expect(within(rows[1]!).queryByText("New repo")).toBeNull();
    expect(within(rows[2]!).getByText("New repo")).toBeTruthy();
  });

  it("filters to new repos when there are older ones too, numbering from 1", () => {
    render(<BuilderRepoList repos={[repo(1, 400), repo(2, 10)]} now={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: /New in the last 90 days · 1/ }));
    const rows = screen.getAllByTestId("row");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toContain("1 acme/r2");
    fireEvent.click(screen.getByRole("button", { name: /All · 2/ }));
    expect(screen.getAllByTestId("row")).toHaveLength(2);
  });

  it("shows no filter when every repo is new or none is", () => {
    const { unmount } = render(<BuilderRepoList repos={[repo(1, 5)]} now={NOW} />);
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getAllByTestId("row")).toHaveLength(1);
    unmount();
    render(<BuilderRepoList repos={[repo(1, 500), repo(2, 600)]} now={NOW} />);
    expect(screen.queryByRole("group")).toBeNull();
  });
});

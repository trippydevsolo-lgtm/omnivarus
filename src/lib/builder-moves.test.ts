import { describe, expect, it } from "vitest";

import { builderMoves, type MoveRowIn } from "./builder-moves";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const repo = (n: string) => ({ full_name: `a/${n}`, owner: "a", name: n, sector: "DevTools" });

describe("builderMoves", () => {
  it("returns null when nothing is recorded", () => {
    expect(builderMoves([], NOW)).toBeNull();
    expect(
      builderMoves(
        [{ move: "started", moved_at: "nope", first_commit_at: null, repo: repo("x") }],
        NOW,
      ),
    ).toBeNull();
  });

  it("counts started, joined and the last 30 days, newest first", () => {
    const rows: MoveRowIn[] = [
      { move: "started", moved_at: ago(40), first_commit_at: ago(41), repo: repo("old") },
      { move: "joined", moved_at: ago(2), first_commit_at: ago(5), repo: repo("new") },
      { move: "started", moved_at: ago(30), first_commit_at: null, repo: repo("edge") },
    ];
    const m = builderMoves(rows, NOW)!;
    expect(m.started).toBe(2);
    expect(m.joined).toBe(1);
    expect(m.last30).toBe(2);
    expect(m.rows.map((r) => r.repo.name)).toEqual(["new", "edge", "old"]);
  });

  it("keeps the first commit only for joined moves", () => {
    const m = builderMoves(
      [
        { move: "started", moved_at: ago(1), first_commit_at: ago(3), repo: repo("s") },
        { move: "joined", moved_at: ago(1), first_commit_at: ago(4), repo: repo("j") },
      ],
      NOW,
    )!;
    expect(m.rows.find((r) => r.repo.name === "s")!.firstCommit).toBeNull();
    expect(m.rows.find((r) => r.repo.name === "j")!.firstCommit).toBe(ago(4));
  });
});

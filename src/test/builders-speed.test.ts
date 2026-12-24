import { describe, expect, it, vi } from "vitest";

import { packAuthors, unpackAuthors, type RankedAuthor } from "@/lib/builders";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    handler: (f: unknown) => f,
    inputValidator: () => ({ handler: (f: unknown) => f }),
  }),
}));
vi.mock("@/lib/builders.server", () => ({}));
vi.mock("@/lib/page-snapshots.server", () => ({ snapshotGet: vi.fn() }));

const A: RankedAuthor[] = [
  {
    owner: "zarf-dev",
    avatar_url: "https://avatars.githubusercontent.com/u/125240963?v=4",
    repos: 1,
    stars: 2140,
    momentum: 0.3,
    top_repo: "zarf",
    top_sector: "Supply Chain",
  },
  {
    owner: "no-face",
    avatar_url: null,
    repos: 3,
    stars: 9,
    momentum: 0,
    top_repo: "x",
    top_sector: "Rust",
  },
  {
    owner: "elsewhere",
    avatar_url: "https://example.com/a.png?x=1",
    repos: 2,
    stars: 5,
    momentum: 51.25,
    top_repo: "y",
    top_sector: "DevTools",
  },
];

describe("packed Builders ranking", () => {
  it("gives back exactly what went in", () => {
    expect(unpackAuthors(JSON.parse(JSON.stringify(packAuthors(A))))).toEqual(A);
  });
  it("is much smaller than the plain list", () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ ...A[0]!, owner: `owner-${i}` }));
    const plain = JSON.stringify(many).length;
    const packed = JSON.stringify(packAuthors(many)).length;
    expect(packed).toBeLessThan(plain * 0.6);
  });
});

describe("cachedUnlessFailed", () => {
  it("keeps a full answer and never a partial one", async () => {
    const { cachedUnlessFailed } = await import("@/lib/builders.functions");
    let calls = 0;
    const partial = async (r: { failed: boolean }) => {
      calls++;
      r.failed = true;
      return calls;
    };
    expect(await cachedUnlessFailed("t-partial", partial)).toBe(1);
    expect(await cachedUnlessFailed("t-partial", partial)).toBe(2);
    let full = 0;
    const ok = async () => ++full;
    expect(await cachedUnlessFailed("t-full", ok)).toBe(1);
    expect(await cachedUnlessFailed("t-full", ok)).toBe(1);
  });
  it("shares one partial answer with visitors who arrived together", async () => {
    const { cachedUnlessFailed } = await import("@/lib/builders.functions");
    const slow = async (r: { failed: boolean }) => {
      await new Promise((res) => setTimeout(res, 10));
      r.failed = true;
      return "half";
    };
    const both = await Promise.all([
      cachedUnlessFailed("t-share", slow),
      cachedUnlessFailed("t-share", slow),
    ]);
    expect(both).toEqual(["half", "half"]);
  });
});

import { describe, expect, it } from "vitest";
import { squarify } from "@/lib/treemap";

const area = (r: { w: number; h: number }) => r.w * r.h;

describe("squarify", () => {
  it("fills the box exactly, with areas in proportion to values", () => {
    const items = [6, 6, 4, 3, 2, 2, 1].map((v, i) => ({ id: `s${i}`, value: v }));
    const rects = squarify(items, 6, 4);
    expect(rects).toHaveLength(7);
    const total = rects.reduce((n, r) => n + area(r), 0);
    expect(total).toBeCloseTo(24, 6);
    for (const r of rects) {
      const v = items.find((i) => i.id === r.id)!.value;
      expect(area(r)).toBeCloseTo(v, 6);
      expect(r.x).toBeGreaterThanOrEqual(-1e-9);
      expect(r.y).toBeGreaterThanOrEqual(-1e-9);
      expect(r.x + r.w).toBeLessThanOrEqual(6 + 1e-9);
      expect(r.y + r.h).toBeLessThanOrEqual(4 + 1e-9);
    }
  });

  it("never overlaps two tiles", () => {
    const items = Array.from({ length: 28 }, (_, i) => ({
      id: `s${i}`,
      value: 10 + ((i * 37) % 400),
    }));
    const rects = squarify(items, 100, 160);
    for (let a = 0; a < rects.length; a++)
      for (let b = a + 1; b < rects.length; b++) {
        const p = rects[a]!;
        const q = rects[b]!;
        const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
        const oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
        expect(ox > 1e-6 && oy > 1e-6).toBe(false);
      }
  });

  it("drops empty and broken values, and handles nothing to draw", () => {
    expect(squarify([], 10, 10)).toEqual([]);
    expect(
      squarify(
        [
          { id: "a", value: 0 },
          { id: "b", value: Number.NaN },
        ],
        10,
        10,
      ),
    ).toEqual([]);
    const one = squarify(
      [
        { id: "a", value: 5 },
        { id: "z", value: -1 },
      ],
      10,
      10,
    );
    expect(one).toEqual([{ id: "a", x: 0, y: 0, w: 10, h: 10 }]);
  });

  it("puts the largest first, in a stable order for ties", () => {
    const r = squarify(
      [
        { id: "b", value: 1 },
        { id: "a", value: 1 },
        { id: "c", value: 3 },
      ],
      4,
      4,
    );
    expect(r.map((x) => x.id)).toEqual(["c", "a", "b"]);
  });
});

// Squarified treemap layout (Bruls, Huizing and van Wijk): each item gets a rectangle whose area is
// in proportion to its value, kept as close to square as the order allows. Pure, no DOM.

export type TreemapItem = { id: string; value: number };
/** Position and size in the same units as the box passed in. */
export type TreemapRect = { id: string; x: number; y: number; w: number; h: number };

type Box = { x: number; y: number; w: number; h: number };

function worst(row: number[], side: number): number {
  if (row.length === 0) return Infinity;
  const sum = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  const s2 = side * side;
  const sum2 = sum * sum;
  return Math.max((s2 * max) / sum2, sum2 / (s2 * min));
}

/** Lays out items with a value above 0, largest first, inside a width × height box. */
export function squarify(items: TreemapItem[], width: number, height: number): TreemapRect[] {
  const list = items
    .filter((i) => Number.isFinite(i.value) && i.value > 0)
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  if (list.length === 0 || width <= 0 || height <= 0) return [];
  const total = list.reduce((n, i) => n + i.value, 0);
  const scale = (width * height) / total;
  const areas = list.map((i) => i.value * scale);
  const out: TreemapRect[] = [];
  let box: Box = { x: 0, y: 0, w: width, h: height };
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(box.w, box.h);
    const row: number[] = [areas[i] ?? 0];
    let j = i + 1;
    while (j < areas.length) {
      const next = [...row, areas[j] ?? 0];
      if (worst(next, side) > worst(row, side)) break;
      row.push(areas[j] ?? 0);
      j++;
    }
    const rowSum = row.reduce((a, b) => a + b, 0);
    const last = j >= areas.length;
    if (box.w >= box.h) {
      // Column on the left, full height.
      const cw = last ? box.w : rowSum / box.h;
      let y = box.y;
      row.forEach((a, k) => {
        const h = k === row.length - 1 ? box.y + box.h - y : a / cw;
        out.push({ id: list[i + k]!.id, x: box.x, y, w: cw, h });
        y += h;
      });
      box = { x: box.x + cw, y: box.y, w: box.w - cw, h: box.h };
    } else {
      // Row along the top, full width.
      const rh = last ? box.h : rowSum / box.w;
      let x = box.x;
      row.forEach((a, k) => {
        const w = k === row.length - 1 ? box.x + box.w - x : a / rh;
        out.push({ id: list[i + k]!.id, x, y: box.y, w, h: rh });
        x += w;
      });
      box = { x: box.x, y: box.y + rh, w: box.w, h: box.h - rh };
    }
    i = j;
  }
  return out;
}

/** Page numbers to show in a pager: always first and last, a window around the current page,
 * and "gap" where pages are skipped. Never more than about 9 items, so it fits one row. */
export type PagerItem = number | "gap";

export function pageItems(current: number, total: number, around = 1): PagerItem[] {
  const last = Math.max(1, Math.floor(total));
  const cur = clampPage(current, last);
  if (last <= 5 + around * 2) return Array.from({ length: last }, (_, i) => i + 1);
  let start = Math.max(2, cur - around);
  let end = Math.min(last - 1, cur + around);
  // Keep the window the same width near either end so the pager doesn't jump around.
  const width = around * 2 + 1;
  if (cur - around <= 2) end = Math.min(last - 1, 1 + width + 1);
  if (cur + around >= last - 1) start = Math.max(2, last - width - 1);
  const out: PagerItem[] = [1];
  if (start > 2) out.push("gap");
  for (let p = start; p <= end; p++) out.push(p);
  if (end < last - 1) out.push("gap");
  out.push(last);
  return out;
}

/** Turns whatever someone typed into a valid page, or null when it isn't a number. */
export function parsePage(input: string, total: number): number | null {
  const n = Number.parseInt(input.trim(), 10);
  if (!Number.isFinite(n)) return null;
  return clampPage(n, total);
}

export function clampPage(n: number, total: number): number {
  return Math.min(Math.max(1, Math.floor(total)), Math.max(1, Math.floor(n)));
}

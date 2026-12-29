import { describe, expect, it } from "vitest";
import { revealTab, STRIP_PAD } from "@/lib/tab-strip";

// A strip of tabs as plain objects: each tab's link sits at its li's left edge.
function strip(widths: number[], open: number, clientWidth: number) {
  let x = 0;
  const lis = widths.map((w) => {
    const li = { offsetLeft: x, offsetWidth: w, previousElementSibling: null as unknown };
    x += w + 4;
    return li;
  });
  lis.forEach((li, i) => (li.previousElementSibling = i > 0 ? lis[i - 1] : null));
  const on = {
    offsetLeft: lis[open]!.offsetLeft,
    offsetWidth: widths[open],
    parentElement: lis[open],
  };
  const ul = {
    scrollWidth: x - 4,
    clientWidth,
    scrollLeft: 0,
    style: { paddingInlineEnd: "" },
    children: lis,
  };
  revealTab(ul as unknown as HTMLElement, on as unknown as HTMLElement);
  return { ul, lis };
}

describe("revealTab", () => {
  it("starts on a whole tab: the one before the open tab, clear of the arrow", () => {
    const { ul, lis } = strip([90, 100, 130, 90, 110, 160, 110], 3, 330);
    expect(ul.scrollLeft).toBe(lis[2]!.offsetLeft - STRIP_PAD);
  });
  it("falls back to the open tab itself when both don't fit", () => {
    const { ul, lis } = strip([90, 100, 200, 250, 110], 3, 300);
    expect(ul.scrollLeft).toBe(lis[3]!.offsetLeft - STRIP_PAD);
  });
  it("stays at the start for the first tabs and never scrolls past the end", () => {
    expect(strip([90, 100, 130, 90, 110], 0, 300).ul.scrollLeft).toBe(0);
    expect(strip([90, 100, 130, 90, 110], 1, 300).ul.scrollLeft).toBe(0);
    // The last tab: the strip gets room after it so the tab before starts whole, clear of the ‹.
    const { ul: end, lis } = strip([90, 100, 130, 90, 110], 4, 300);
    expect(end.scrollLeft).toBe(lis[3]!.offsetLeft - STRIP_PAD);
    expect(end.style.paddingInlineEnd).toBe(
      `${lis[3]!.offsetLeft - STRIP_PAD - (end.scrollWidth - end.clientWidth)}px`,
    );
  });
  it("scrolls to the end rather than open a blank over a third of the strip", () => {
    const { ul } = strip([90, 100, 130, 60, 250, 110], 5, 300);
    expect(ul.scrollLeft).toBe(ul.scrollWidth - ul.clientWidth);
    expect(ul.style.paddingInlineEnd).toBe("");
  });
  it("leaves a strip that fits alone", () => {
    expect(strip([60, 60], 1, 300).ul.scrollLeft).toBe(0);
  });
});

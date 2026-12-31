// PR #237: tab strips read their cut-off edges the same way in right-to-left pages, the
// fades flip with the reading direction, and the changelog entry uses each locale's page names.
import { act, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { fadeClass, useScrollEdges } from "@/lib/use-edge-fade";

const strip = (scrollLeft: number) => {
  const el = document.createElement("ul");
  Object.defineProperty(el, "clientWidth", { value: 300 });
  Object.defineProperty(el, "scrollWidth", { value: 900 });
  el.scrollLeft = 0;
  Object.defineProperty(el, "scrollLeft", { value: scrollLeft, writable: true });
  return el;
};

const edgesAt = (scrollLeft: number) => {
  const ref = { current: strip(scrollLeft) };
  const { result } = renderHook(() => useScrollEdges(ref, 0));
  return result.current;
};

describe("tab strip edges in both reading directions", () => {
  it("left-to-right: start, middle and end", () => {
    expect(edgesAt(0)).toEqual({ start: false, end: true });
    expect(edgesAt(300)).toEqual({ start: true, end: true });
    expect(edgesAt(600)).toEqual({ start: true, end: false });
  });

  it("right-to-left: negative scroll positions read the same way", () => {
    expect(edgesAt(-0)).toEqual({ start: false, end: true });
    expect(edgesAt(-300)).toEqual({ start: true, end: true });
    expect(edgesAt(-600)).toEqual({ start: true, end: false });
  });

  it("updates when the strip scrolls", () => {
    const el = strip(0);
    const ref = { current: el };
    const { result } = renderHook(() => useScrollEdges(ref, 0));
    expect(result.current.start).toBe(false);
    act(() => {
      el.scrollLeft = -600;
      el.dispatchEvent(new Event("scroll"));
    });
    expect(result.current).toEqual({ start: true, end: false });
  });

  it("one-sided fades flip in right-to-left pages", () => {
    expect(fadeClass({ start: true, end: false })).toContain(
      "rtl:[mask-image:linear-gradient(to_left",
    );
    expect(fadeClass({ start: false, end: true })).toContain(
      "rtl:[mask-image:linear-gradient(to_right",
    );
  });
});

describe("changelog entry uses each locale's own page names", () => {
  const key =
    "On narrow phones the status strip wraps and the header grows, so the sticky tab bars slid under it and jump links landed behind it. The header now reports its real height, so tab bars, side menus and anchors on Called it, Sectors, Screener, Movers, Builders and the home page sit just below it on every screen size. Tab-strip arrows and fades now follow the reading direction in Arabic, and bottom-bar labels such as Watchlist fit on 320px phones. Display only: no database, score, label, flag or Call changes.";
  for (const c of "af ar de es fr hi ja ko pt ru zh".split(" ")) {
    it(`${c}`, () => {
      const d = JSON.parse(readFileSync(`src/i18n/locales/${c}.json`, "utf8")) as Record<
        string,
        string
      >;
      for (const name of ["Sectors", "Movers"]) {
        expect(d[key]).toContain(d[name]);
        if (d[name] !== name) expect(d[key]).not.toContain(name);
      }
    });
  }
});

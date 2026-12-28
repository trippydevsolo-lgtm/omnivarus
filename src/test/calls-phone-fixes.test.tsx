// Phone fixes on the Calls pages: arrows on a cut-off tab strip, and the new strings in every locale.
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EdgeArrows } from "@/components/page-tabs";
import { fadeClass } from "@/lib/use-edge-fade";

describe("tab strip edge arrows", () => {
  it("shows an arrow only on the side that is cut off", () => {
    const { rerender } = render(<EdgeArrows edges={{ start: false, end: true }} />);
    expect(screen.getByTestId("tabs-more")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByTestId("tabs-less")).toBeNull();
    rerender(<EdgeArrows edges={{ start: true, end: false }} />);
    expect(screen.getByTestId("tabs-less")).toBeInTheDocument();
    expect(screen.queryByTestId("tabs-more")).toBeNull();
    rerender(<EdgeArrows edges={{ start: false, end: false }} />);
    expect(screen.queryByTestId("tabs-more")).toBeNull();
  });

  it("keeps the same fade classes as before", () => {
    expect(fadeClass({ start: false, end: false })).toBe("");
    expect(fadeClass({ start: false, end: true })).toContain("to_left");
    expect(fadeClass({ start: true, end: true })).toContain("calc(100%-28px)");
  });
});

describe("new Calls strings", () => {
  const keys = ["So far, not a grade. Graded on {d}.", "Mark at {time} UTC"];
  for (const c of "af ar de es fr hi ja ko pt ru zh".split(" ")) {
    it(`${c} has them, with the same placeholders`, () => {
      const d = JSON.parse(readFileSync(`src/i18n/locales/${c}.json`, "utf8")) as Record<
        string,
        string
      >;
      for (const k of keys) {
        expect(d[k]).toBeTruthy();
        expect(d[k]!.match(/\{\w+\}/g)).toEqual(k.match(/\{\w+\}/g));
      }
    });
  }
});

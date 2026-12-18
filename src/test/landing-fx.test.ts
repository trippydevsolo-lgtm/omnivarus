import { describe, expect, it } from "vitest";

import {
  chapter,
  chapterAnchor,
  chapterLabel,
  chapterNumber,
  CHAPTERS,
  countAt,
  easeOutCubic,
} from "@/lib/landing-fx";

describe("landing chapters", () => {
  it("numbers chapters in page order with two digits", () => {
    expect(chapterNumber("what")).toBe("01");
    expect(chapterNumber("radar")).toBe("02");
    expect(chapterNumber("early")).toBe("03");
    expect(chapterNumber("method")).toBe(String(CHAPTERS.length).padStart(2, "0"));
  });

  it("has unique ids and anchors", () => {
    const ids = CHAPTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chapterAnchor("qday")).toBe("ch-qday");
    expect(chapterLabel("qday")).toBe("Q-Day");
  });

  it("spreads id, chapter and reveal kind onto a section", () => {
    expect(chapter("fight", "fight")).toEqual({
      id: "ch-fight",
      "data-chapter": "fight",
      "data-reveal": "fight",
    });
    expect(chapter("labels")["data-reveal"]).toBe("rise");
  });
});

describe("count-up maths", () => {
  it("eases out and clamps", () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });

  it("starts at 0 and always lands exactly on the value", () => {
    expect(countAt(30, 0)).toBe(0);
    expect(countAt(30, 1)).toBe(30);
    expect(countAt(30, 1.4)).toBe(30);
    expect(countAt(15, 0.5)).toBeLessThanOrEqual(15);
  });
});

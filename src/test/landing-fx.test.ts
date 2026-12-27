import { describe, expect, it } from "vitest";

import {
  chapter,
  chapterAnchor,
  chapterLabel,
  chapterNumber,
  CHAPTERS,
  countAt,
  easeOutCubic,
  rankByEarlySignal,
} from "@/lib/landing-fx";

describe("landing chapters", () => {
  it("numbers chapters in page order with two digits", () => {
    expect(chapterNumber("what")).toBe("01");
    expect(chapterNumber("radar")).toBe("02");
    expect(chapterNumber("early")).toBe("03");
    expect(chapterNumber("method")).toBe(String(CHAPTERS.length).padStart(2, "0"));
    expect(CHAPTERS.length).toBeLessThanOrEqual(8);
  });

  it("has unique ids and anchors", () => {
    const ids = CHAPTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chapterAnchor("qday")).toBe("ch-qday");
    expect(chapterLabel("qday")).toBe("Q-Day");
  });

  it("spreads id, chapter and reveal kind onto a section", () => {
    expect(chapter("dossier", "unfold")).toEqual({
      id: "ch-dossier",
      "data-chapter": "dossier",
      "data-reveal": "unfold",
    });
    expect(chapter("what")["data-reveal"]).toBe("rise");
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

describe("home Top 5 Early Signal order", () => {
  const row = (
    id: number,
    extra: Partial<{
      early_score: number | null;
      early_prev: number | null;
      early_days: number;
      early_conf: number | null;
      momentum: number;
    }> = {},
  ) => ({
    id,
    early_score: 40,
    early_prev: 40,
    early_days: 10,
    early_conf: 80,
    momentum: id,
    ...extra,
  });

  it("ranks ready Early Signal scores ahead of warming-up rows, then by momentum", () => {
    const ranked = rankByEarlySignal([
      row(1, { momentum: 90, early_score: 20 }),
      row(2, { momentum: 80, early_days: 3, early_score: 99 }),
      row(3, { momentum: 10, early_score: 70 }),
      row(4, { momentum: 50, early_score: 70 }),
    ]);
    expect(ranked.map((r) => r.id)).toEqual([4, 3, 1, 2]);
  });
});

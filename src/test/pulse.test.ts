import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { EMPTY_COUNTS, topSignals, watchedLabel } from "@/lib/pulse";

import { latestFunction } from "./sql";

describe("screener watch and signal counts", () => {
  it("shows the most voted signals first and leaves out signals with no votes", () => {
    const counts = { ...EMPTY_COUNTS, boost: 2, docs: 5, friction: 2 };
    expect(topSignals(counts).map((s) => [s.label, s.votes])).toEqual([
      ["Great docs", 5],
      ["Boost", 2],
    ]);
    expect(topSignals(EMPTY_COUNTS)).toEqual([]);
  });

  it('words the watch total as "Watched by N"', () => {
    expect(watchedLabel(0)).toBe("Watched by 0");
    expect(watchedLabel(1234)).toBe("Watched by 1,234");
  });

  it("Most watched ordering returns ids and totals only, never who watched", () => {
    const fn = latestFunction("screener_most_watched") ?? "";
    expect(/returns table\(([^)]*)\)/i.exec(fn)?.[1]).toBe(
      "id bigint, watchers integer, total bigint",
    );
    expect(fn.match(/user_id/g)).toEqual(["user_id"]);
    expect(fn).toContain("count(distinct i.user_id)");
    expect(fn).not.toMatch(/\b(insert|update|delete)\b/i);
  });

  it("watch and vote totals never reach Early Signal, calls or labels", () => {
    for (const f of ["early.ts", "early.server.ts", "signals.ts"]) {
      const src = readFileSync(join(process.cwd(), "src/lib", f), "utf8");
      expect(src).not.toMatch(/screener_most_watched|repo_public_counts|@\/lib\/pulse|\.\/pulse/);
    }
  });
});

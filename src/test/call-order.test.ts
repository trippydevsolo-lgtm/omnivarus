import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Two Calls can share one reading (same called_at). /calls/<n> breaks the tie by id, so every
// list that numbers Calls by position must too, or Call #4 and #5 swap between pages.
const src = (p: string) => readFileSync(resolve(process.cwd(), "src", p), "utf8");
const body = (file: string, fn: string) => {
  const s = src(file);
  const i = s.indexOf(`function ${fn}(`);
  expect(i).toBeGreaterThan(-1);
  return s.slice(i, s.indexOf("\n}\n", i));
};

describe("Call numbering order", () => {
  it("the Calls list breaks same-reading ties by id, newest first", () => {
    expect(body("lib/early.server.ts", "loadCalls")).toMatch(
      /order\("called_at", \{ ascending: false \}\)\s*\.order\("id", \{ ascending: false \}\)/,
    );
  });
  it("the receipt page keeps time then id, oldest first", () => {
    expect(body("lib/early.server.ts", "loadCall")).toMatch(
      /order\("called_at", \{ ascending: true \}\)\s*\.order\("id", \{ ascending: true \}\)/,
    );
  });
});

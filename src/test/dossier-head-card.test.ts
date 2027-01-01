import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The dossier header is one Wide card: actions in its footer, one compare control, GitHub as an outline.
const src = readFileSync("src/components/dossier.tsx", "utf8");
const head = src.slice(src.indexOf('data-testid="dossier-head"'), src.indexOf("{verdict}"));

describe("dossier header card", () => {
  it("is a wide card with a footer bar", () => {
    expect(head).toContain('className="card card-wide"');
    expect(head).toContain("card-foot");
  });
  it("has one compare control, not a second Compare link", () => {
    expect(head).toContain("<CompareButton");
    expect(head).not.toContain('to="/compare"');
  });
  it("shows GitHub as an outline button, not a solid green one", () => {
    expect(head).toContain('className="btn-cut min-h-11"');
    expect(head).not.toContain("bg-signal");
  });
});

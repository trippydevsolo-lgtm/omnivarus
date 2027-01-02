import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const graph = readFileSync("src/routes/graph.tsx", "utf8");
const dossier = readFileSync("src/components/dossier.tsx", "utf8");

describe("Builder graph on the card design", () => {
  it("puts the controls in the shared sort card and frames the map and side panel as cards", () => {
    expect(graph).toContain("cn(T.bar");
    expect(graph).not.toContain('className="well relative overflow-hidden"');
    expect(graph).not.toContain('<aside className="panel');
    expect(graph).not.toContain('<ul className="panel">');
    expect(graph).toContain("{builders} builders · {repos} repos");
  });
  it("keeps the map hint on the reading start side for RTL", () => {
    expect(graph).toContain("bottom-2 start-2");
  });
  it("wraps long repo names in the shared-builders list instead of cutting them", () => {
    expect(graph).not.toMatch(/row-link block truncate/);
  });
});

describe("Dossier Rivals on the card design", () => {
  it("puts the fight card table in a card tabbed with both names", () => {
    expect(dossier).toContain('tr("{a} vs {b}", { a: repo.name, b: rival.name })');
    expect(dossier).not.toMatch(/max-w-28 truncate/);
  });
});

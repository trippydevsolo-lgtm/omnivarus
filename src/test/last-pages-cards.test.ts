import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import ar from "@/i18n/locales/ar.json";
import de from "@/i18n/locales/de.json";

// Watchlist, Status, Badge and Scanner: the last pages moved to the matte card surface.
const read = (p: string) => readFileSync(p, "utf8");
const watch = read("src/routes/watchlist.tsx");
const status = read("src/routes/status.tsx");
const badge = read("src/routes/badge.tsx");
const scanner = read("src/routes/scanner.tsx");
const report = read("src/components/pq-report.tsx");
const oldBox = /className="(?:panel|well|well-grid)\b/;

describe("last pages on cards", () => {
  it("watchlist: repos use the Screener card, untracked repos and builders are cards", () => {
    expect(watch).toContain("<RepoCard repo={repo} rank={i + 1} description />");
    expect(watch).toContain('{tr("Not tracked yet")}');
    expect(watch).not.toMatch(oldBox);
    expect(watch).not.toMatch(/\btruncate\b/);
  });
  it("status: headline, parts, uptime, answer time and maintenance are cards", () => {
    expect(status).toContain('className="card card-wide mt-8"');
    expect(status).toContain('<ul className="card divide-y divide-border">');
    expect(status).toContain('data-tone="warn"');
    expect(status).not.toMatch(oldBox);
    expect(status).not.toContain("border-2");
  });
  it("badge: notes and featured lists are cards, names wrap", () => {
    expect(badge).not.toMatch(oldBox);
    expect(badge).not.toMatch(/\btruncate\b/);
    expect(badge).toContain("btn-cut");
  });
  it("scanner and report: checks, latest reports and the report sit on cards", () => {
    expect(scanner).not.toMatch(oldBox);
    expect(scanner).not.toMatch(/\btruncate\b/);
    expect(scanner).toContain('className="card h-full"');
    expect(report).not.toMatch(oldBox);
    expect(report).not.toContain("border-warn/50");
    expect(report).not.toContain("border-l-2");
  });
  it("report readings and evidence steps are translated", () => {
    expect(report).toContain('tr("{n} files", { n: num(f.hits) })');
    expect(report).toContain('msg("Reached")');
    expect(report).toContain("{tr(step.rule)}");
    for (const k of ["Reached", "Mentioned", "{n} files", "{n} in all", "None published"]) {
      expect((de as Record<string, string>)[k]).toBeTruthy();
      expect((ar as Record<string, string>)[k]).toBeTruthy();
    }
  });
});

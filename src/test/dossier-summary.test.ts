import { describe, expect, it } from "vitest";

import {
  dossierSummary,
  summaryMeta,
  summarySentences,
  type SummaryRepo,
} from "@/lib/dossier-summary";

const base: SummaryRepo & { description: string | null } = {
  full_name: "acme/rocket",
  description: "A fast rocket.",
  language: "Rust",
  sector: "Developer Tools",
  stars: 12_000,
  forks: 800,
  momentum: 0,
  v1h: 0,
  v1h_measured: false,
  v24h: 0,
  v24h_measured: false,
  v7d: 0,
  v7d_measured: false,
  archived: false,
  flag_reasons: [],
  scan: null,
  call: null,
};

describe("dossier summary", () => {
  it("says growth is not measured yet instead of guessing", () => {
    const s = dossierSummary({ ...base, v7d: 50, momentum: 40 });
    expect(s).toContain(
      "acme/rocket is a Rust repo in the Developer Tools sector, with 12,000 stars and 800 forks.",
    );
    expect(s).toContain("Growth isn't measured yet");
    expect(s).not.toMatch(/gained|Breakout/);
    expect(s).toContain("No dependency scan is on file yet.");
  });

  it("uses measured 7-day growth and Breakout only when measured", () => {
    const s = dossierSummary({
      ...base,
      v7d: 20,
      v7d_measured: true,
      v24h: 30,
      v24h_measured: true,
      v1h: 1,
      v1h_measured: true,
      momentum: 60,
    });
    expect(s).toContain("it gained 2,000 stars");
    expect(s).toContain("Breakout");
  });

  it("falls back to the measured day when 7 days aren't ready", () => {
    expect(dossierSummary({ ...base, v24h: 1, v24h_measured: true })).toContain(
      "Measured over the last day, it gained 119 stars; a 7-day reading isn't ready yet.",
    );
    expect(dossierSummary({ ...base, v24h: -1, v24h_measured: true })).toContain("it lost stars");
  });

  it("never calls an empty scan a problem or proof of safety", () => {
    const clean = dossierSummary({
      ...base,
      scan: { scanned_at: "2026-12-20T10:00:00Z", affected: 0, advisories: 0 },
    });
    expect(clean).toContain(
      "found no packages with known advisories, which is not a guarantee of safety",
    );
    const some = dossierSummary({
      ...base,
      scan: { scanned_at: "2026-12-20T10:00:00Z", affected: 3, advisories: 5 },
    });
    expect(some).toContain("counted 3 packages with known advisories");
  });

  it("puts stored warnings first and says Web3 checks are not an audit", () => {
    const s = summarySentences({ ...base, sector: "Web3", flag_reasons: ["manual-lure"] });
    expect(s.join(" ")).toContain("stored warnings");
    expect(s.join(" ")).not.toContain("dependency scan");
    expect(s.join(" ")).toContain("not a smart-contract audit");
  });

  it("handles unsorted repos, archived repos and Calls", () => {
    const s = dossierSummary({
      ...base,
      sector: "Uncatalogued",
      archived: true,
      call: { n: 4, called_at: "2026-12-24T11:00:00Z", stars_at_call: 7327, result7: "Due 31 Dec" },
    });
    expect(s).toContain("isn't sorted into a sector yet");
    expect(s).toContain("archived");
    expect(s).toContain("Call #4 on 24 Dec 2026 at 7,327 stars; its 7-day grade is due 31 Dec.");
    expect(
      dossierSummary({
        ...base,
        call: { n: 1, called_at: "2026-12-21T11:00:00Z", stars_at_call: 1, result7: "Hit" },
      }),
    ).toContain("it hit its 7-day target");
  });

  it("passes every sentence through the translator", () => {
    const seen: string[] = [];
    dossierSummary(
      {
        ...base,
        call: { n: 1, called_at: "2026-12-21T11:00:00Z", stars_at_call: 1, result7: "Miss" },
      },
      (k) => {
        seen.push(k);
        return "x";
      },
    );
    expect(seen).toContain("it missed its 7-day target");
    expect(seen.length).toBeGreaterThanOrEqual(4);
  });

  it("keeps the meta description to whole sentences within 158 characters", () => {
    for (const r of [base, { ...base, full_name: `${"a".repeat(90)}/${"b".repeat(90)}` }]) {
      const m = summaryMeta(r);
      expect(m.length).toBeLessThanOrEqual(158);
      expect(m.length).toBeGreaterThan(20);
    }
    expect(summaryMeta(base)).toMatch(/^acme\/rocket is a Rust repo/);
  });

  it("reads differently for different repos", () => {
    expect(summaryMeta(base)).not.toBe(
      summaryMeta({ ...base, full_name: "x/y", sector: "Web3", stars: 5 }),
    );
  });
});

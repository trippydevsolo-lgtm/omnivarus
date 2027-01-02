import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(`src/${file}`, "utf8");

describe("landing card system", () => {
  it("uses the matte card surface instead of the old panels and wells", () => {
    for (const f of [
      "routes/index.tsx",
      "components/open-source.tsx",
      "components/landing-called.tsx",
      "components/landing-safe.tsx",
    ]) {
      // Contributor avatars keep their small tile; every box and list around them is a card.
      const src = read(f).replaceAll('className="panel row-tap block"', "");
      expect(src, f).not.toMatch(/className="(panel|well|well-grid)[ "]/);
      expect(src, f).toMatch(/\bcard\b/);
    }
  });

  it("puts the hero window and the live dossier on cards (wells stay inside them)", () => {
    expect(read("components/hero-window.tsx")).toContain('className="card min-w-0"');
    expect(read("components/hero-dossier.tsx")).toContain('"hero-dossier card card-wide min-w-0"');
  });

  it("gives each offer a numbered tab, a framed live view and a text link (bento, 2 Jan 2027)", () => {
    const src = read("components/landing-offers.tsx");
    expect(src).toContain('className="card-tab num"');
    expect(src).toContain("offer-frame");
    expect(src).not.toContain("btn-cut");
    expect(read("routes/index.tsx")).toContain("<LandingOffers");
  });

  it("translates the contributor commit count instead of adding an English s", () => {
    const src = read("components/open-source.tsx");
    expect(src).not.toContain("commit${");
    expect(src).toContain('"{n} commits"');
  });
});

describe("section endings and phone action buttons", () => {
  it("fades the node backdrop through its parent mask instead of replacing it", () => {
    expect(read("routes/index.tsx")).toContain('<div className="fx-nodes absolute inset-0" />');
  });

  it("keeps wide-screen spacing a little larger than phones, without empty screens", () => {
    expect(read("routes/index.tsx")).toContain('const PAD = "py-12 sm:py-16 lg:py-16 2xl:py-20";');
  });

  it("shows Watch and Add to compare as icons on phones, words kept for screen readers", () => {
    for (const f of ["components/repo-bits.tsx", "components/compare-tray.tsx"]) {
      const src = read(f);
      expect(src, f).toContain('className="label-mono max-sm:sr-only"');
      expect(src, f).toContain("title={");
    }
  });
});

describe("landing review as a first-time visitor (2 Jan 2027)", () => {
  const home = read("routes/index.tsx");

  it("drops the second live dossier but keeps the checklist and the link to a live one", () => {
    expect(home).not.toContain("<HeroDossier");
    expect(home).toContain("<SafeChecklist");
    expect(home).toContain('tr("Open a live dossier")');
  });

  it("shows the fixed Early Signal weights without counting up", () => {
    const looks = read("components/landing-looks.tsx");
    expect(home).not.toContain("CountUp");
    expect(looks).not.toContain("CountUp");
    expect(home).toContain("<WeightBar copy={EARLY_COPY} />");
    expect(looks).toContain("{p.weight}");
  });

  it("folds the formulas behind one button above Honest answers", () => {
    const fold = home.indexOf('tr("Show the formulas")');
    expect(fold).toBeGreaterThan(0);
    expect(fold).toBeLessThan(home.indexOf('tr("Honest answers")'));
  });

  it("colours radar dots by filter group and puts each colour on its chip", () => {
    const radar = read("components/radar-scope.tsx");
    expect(radar).not.toContain("sectorHue(");
    expect(radar).toContain('"--hue": groupHue(repo.sector)');
    expect(radar).toContain('tr("Colour = sector group, as on the chips above")');
  });

  it("hides stars and forks until they are real numbers", () => {
    expect(read("components/open-source.tsx")).toContain(">= SHOW_FROM");
  });

  it("keeps the sector swipe row as the loading fallback", () => {
    expect(read("components/sector-heat.tsx")).toContain("max-sm:snap-x");
  });
});

describe("lower landing sections each have their own look (2 Jan 2027)", () => {
  const home = read("routes/index.tsx");
  const looks = read("components/landing-looks.tsx");
  it("draws the Early Signal as one bar sized by weight", () => {
    expect(looks).toContain("`${p.weight}fr`");
  });
  it("ranks sectors as bar rows with the scale written out", () => {
    expect(home).toContain("<SectorLeague");
    expect(looks).toContain('tr("Bars are relative to the top sector ({value} of 100).", {');
  });
  it("shows the Q-Day checks as steps, not a second 01 to 04", () => {
    expect(home).toContain("<ScanPipeline steps={SCAN_CHECKS} />");
    expect(home).not.toContain("{SCAN_CHECKS.map(");
  });
  it("lists the ways to help as a git log and translates their titles", () => {
    const os = read("components/open-source.tsx");
    expect(os).toContain("<HelpLog />");
    expect(os).not.toContain("padStart");
    expect(looks).toContain("{tr(w.title)}");
  });
  it("steps heading sizes down on Sectors, Dossier and Method", () => {
    expect(home.match(/className=\{H2_SPLIT\}/g)?.length).toBe(2);
    expect(home).toContain("${H2_SMALL} text-center");
  });
});

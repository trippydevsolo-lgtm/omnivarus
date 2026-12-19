import { describe, expect, it } from "vitest";
import { detectLicense } from "@/lib/license-detect";
import { creativeCommonsNote, licenseTier } from "@/lib/signals";

const CC_BY = `Attribution 4.0 International

=======================================================================

Creative Commons Corporation ("Creative Commons") is not a law firm...

Creative Commons Attribution 4.0 International Public License

By exercising the Licensed Rights (defined below), You accept and agree`;

const MIT = `MIT License

Copyright (c) 2026 Someone

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction...

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

Commons Clause: you may not sell the Software.`;

describe("detectLicense", () => {
  it("names CC-BY-4.0 from its title, not the variants", () => {
    expect(detectLicense(CC_BY).matches).toEqual(["CC-BY-4.0"]);
    expect(
      detectLicense("Creative Commons Attribution-ShareAlike 4.0 International Public License")
        .matches,
    ).toEqual(["CC-BY-SA-4.0"]);
    expect(
      detectLicense(
        "Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International Public License",
      ).matches,
    ).toEqual(["CC-BY-NC-SA-4.0"]);
  });
  it("finds a standard license under extra text, and several in one file", () => {
    expect(detectLicense(MIT).matches).toEqual(["MIT"]);
    const both = `${MIT}\n\nApache License\nVersion 2.0, January 2004\n`;
    expect(detectLicense(both).matches).toEqual(["Apache-2.0", "MIT"]);
  });
  it("keeps GPL apart from LGPL and AGPL", () => {
    expect(
      detectLicense("GNU AFFERO GENERAL PUBLIC LICENSE\nVersion 3, 19 November 2007").matches,
    ).toEqual(["AGPL-3.0"]);
    expect(detectLicense("GNU GENERAL PUBLIC LICENSE\n   Version 3, 29 June 2007").matches).toEqual(
      ["GPL-3.0"],
    );
    expect(
      detectLicense("GNU LESSER GENERAL PUBLIC LICENSE\nVersion 3, 29 June 2007").matches,
    ).toEqual(["LGPL-3.0"]);
  });
  it("tells BSD-2 from BSD-3 and finds nothing in custom terms", () => {
    const bsd2 =
      "Redistributions in binary form must reproduce the above copyright notice, this list";
    expect(detectLicense(bsd2).matches).toEqual(["BSD-2-Clause"]);
    expect(detectLicense(`${bsd2}\nNeither the name of the copyright holder`).matches).toEqual([
      "BSD-3-Clause",
    ]);
    expect(detectLicense("You may use this for personal projects only.").matches).toEqual([]);
  });
});

describe("Creative Commons and Other standard tiers", () => {
  it("groups the CC-BY family, keeps CC0 permissive and names other real licenses", () => {
    expect(licenseTier("CC-BY-4.0")).toBe("Creative Commons");
    expect(licenseTier("CC-BY-NC-SA-4.0")).toBe("Creative Commons");
    expect(licenseTier("CC0-1.0")).toBe("Permissive");
    expect(licenseTier("Artistic-2.0")).toBe("Permissive");
    expect(licenseTier("OFL-1.1")).toBe("Weak copyleft");
    expect(licenseTier("WTFPL")).toBe("Permissive");
    expect(licenseTier("Vim")).toBe("Other standard");
  });
  it("says what a CC variant adds", () => {
    expect(creativeCommonsNote("CC-BY-4.0")).toMatch(/only asks for credit/);
    expect(creativeCommonsNote("CC-BY-NC-ND-4.0")).toMatch(
      /no commercial use, no changed versions/,
    );
    expect(creativeCommonsNote("MIT")).toBeNull();
  });
});

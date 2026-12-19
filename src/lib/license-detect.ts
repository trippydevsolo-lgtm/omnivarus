// Names a license file that GitHub could not match (it answers NOASSERTION, name "Other"),
// by looking for the title or a fixed sentence each standard license text carries.
// Pure, no network: radar.server.ts passes in the file text. A match means the file contains
// that license's wording; it can still carry extra terms, so pages say "matches the wording of".

type Rule = { spdx: string; all: string[]; none?: string[] };

// Most specific first: a Creative Commons variant before plain Attribution, AGPL/LGPL before GPL.
const RULES: Rule[] = [
  { spdx: "CC-BY-NC-ND-4.0", all: ["attribution-noncommercial-noderivatives 4.0 international"] },
  { spdx: "CC-BY-NC-SA-4.0", all: ["attribution-noncommercial-sharealike 4.0 international"] },
  { spdx: "CC-BY-NC-4.0", all: ["attribution-noncommercial 4.0 international"] },
  { spdx: "CC-BY-ND-4.0", all: ["attribution-noderivatives 4.0 international"] },
  { spdx: "CC-BY-SA-4.0", all: ["attribution-sharealike 4.0 international"] },
  {
    spdx: "CC-BY-4.0",
    all: ["creative commons attribution 4.0 international"],
    none: ["sharealike 4.0", "noncommercial 4.0", "noderivatives 4.0"],
  },
  { spdx: "CC-BY-SA-3.0", all: ["attribution-sharealike 3.0 unported"] },
  {
    spdx: "CC-BY-3.0",
    all: ["creative commons attribution 3.0 unported"],
    none: ["sharealike 3.0", "noncommercial 3.0", "noderivs 3.0"],
  },
  { spdx: "CC0-1.0", all: ["cc0 1.0 universal"] },
  { spdx: "AGPL-3.0", all: ["gnu affero general public license", "version 3, 19 november 2007"] },
  { spdx: "LGPL-3.0", all: ["gnu lesser general public license", "version 3, 29 june 2007"] },
  { spdx: "LGPL-2.1", all: ["gnu lesser general public license", "version 2.1, february 1999"] },
  {
    spdx: "GPL-3.0",
    all: ["gnu general public license", "version 3, 29 june 2007"],
    none: ["gnu lesser general public license", "gnu affero general public license"],
  },
  {
    spdx: "GPL-2.0",
    all: ["gnu general public license", "version 2, june 1991"],
    none: ["gnu lesser general public license", "gnu library general public license"],
  },
  { spdx: "MPL-2.0", all: ["mozilla public license version 2.0"] },
  { spdx: "EPL-2.0", all: ["eclipse public license - v 2.0"] },
  { spdx: "Apache-2.0", all: ["apache license", "version 2.0, january 2004"] },
  { spdx: "BUSL-1.1", all: ["business source license 1.1"] },
  { spdx: "SSPL-1.0", all: ["server side public license", "version 1, october 16, 2018"] },
  { spdx: "Elastic-2.0", all: ["elastic license 2.0"] },
  { spdx: "PolyForm-Noncommercial-1.0.0", all: ["polyform noncommercial license 1.0.0"] },
  { spdx: "PolyForm-Shield-1.0.0", all: ["polyform shield license 1.0.0"] },
  {
    spdx: "Unlicense",
    all: ["this is free and unencumbered software released into the public domain"],
  },
  {
    spdx: "ISC",
    all: [
      "permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted",
    ],
  },
  {
    spdx: "MIT",
    all: [
      "permission is hereby granted, free of charge, to any person obtaining a copy",
      "the above copyright notice and this permission notice shall be included",
    ],
  },
  {
    spdx: "BSD-3-Clause",
    all: [
      "redistributions in binary form must reproduce the above copyright notice",
      "neither the name of",
    ],
  },
  {
    spdx: "BSD-2-Clause",
    all: ["redistributions in binary form must reproduce the above copyright notice"],
    none: ["neither the name of"],
  },
];

export type DetectedLicense = {
  /** SPDX ids whose wording is in the file, most specific first. Empty when none match. */
  matches: string[];
};

/** Lower-case, one space between words, no markdown emphasis or quote styling. */
export function normaliseLicenseText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[*_#>`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectLicense(text: string): DetectedLicense {
  const t = normaliseLicenseText(text.slice(0, 200_000));
  const matches: string[] = [];
  for (const r of RULES) {
    if (!r.all.every((p) => t.includes(p))) continue;
    if (r.none?.some((p) => t.includes(p))) continue;
    // A GPL text quotes no other license, but LGPL-3.0 builds on GPL-3.0 and ships beside it:
    // keep both only when both titles are present (handled by the none lists above).
    matches.push(r.spdx);
  }
  return { matches };
}

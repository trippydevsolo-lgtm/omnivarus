import { describe, expect, it } from "vitest";

import { bool, int, oneOf, searchRules, str, withDefault } from "@/lib/search-params";

describe("search rules without zod", () => {
  const rules = searchRules({
    page: int({ min: 1, max: 10 }),
    q: str({ max: 5, re: /^[a-z]*$/ }),
    asc: bool(),
    view: withDefault(oneOf(["list", "grid"]), "list"),
  });

  it("keeps valid values and drops unknown keys", () => {
    expect(rules.parse({ page: 3, q: "abc", asc: true, view: "grid", extra: 1 })).toEqual({
      page: 3,
      q: "abc",
      asc: true,
      view: "grid",
    });
  });

  it("drops bad values the way .optional().catch(undefined) did, and fills defaults", () => {
    const out = rules.parse({ page: 0, q: "TOOLONGX", asc: "yes", view: "table" });
    expect(out).toEqual({ view: "list" });
    expect(Object.keys(out)).toEqual(["view"]);
    expect(rules.parse({ page: 2.5 })).toEqual({ view: "list" });
    expect(rules.parse({ page: 11 })).toEqual({ view: "list" });
    expect(rules.parse(undefined)).toEqual({ view: "list" });
  });
});

describe("pages no longer put zod in the shared script", () => {
  it("route search rules use the small helper", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const routes = readdirSync("src/routes").filter((f) => f.endsWith(".tsx"));
    for (const f of routes) {
      const src = readFileSync(`src/routes/${f}`, "utf8");
      expect(src, f).not.toMatch(/from "zod"/);
    }
  });
});

describe("Screener default input", () => {
  it("matches what the server's own rules fill in", async () => {
    const { SCREENER_DEFAULT_INPUT } = await import("@/lib/radar.functions");
    expect(SCREENER_DEFAULT_INPUT).toEqual({
      q: "",
      sector: "",
      lang: "",
      sort: "momentum",
      asc: false,
      page: 1,
      size: 25,
      flagged: false,
      adult: false,
    });
  }, 30_000);
});

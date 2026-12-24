import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { basicChecks } from "@/lib/basic-checks";
import {
  isEmptyAccount,
  isNewAccount,
  share,
  summarizeStars,
  type Stargazer,
} from "@/lib/starcheck";

const user = (createdAt: string, repos = 3, followers = 2, following = 1) => ({
  createdAt,
  publicRepos: repos,
  followers,
  following,
});

describe("star check", () => {
  it("counts new accounts by age on the day they starred", () => {
    const s: Stargazer = { starredAt: "2026-12-20T00:00:00Z", user: user("2026-12-01T00:00:00Z") };
    expect(isNewAccount(s)).toBe(true);
    expect(isNewAccount({ ...s, user: user("2026-10-01T00:00:00Z") })).toBe(false);
  });

  it("counts empty accounts only when they have nothing at all", () => {
    const at = "2026-12-20T00:00:00Z";
    expect(isEmptyAccount({ starredAt: at, user: user("2020-01-01T00:00:00Z", 0, 0, 0) })).toBe(
      true,
    );
    expect(isEmptyAccount({ starredAt: at, user: user("2020-01-01T00:00:00Z", 0, 0, 1) })).toBe(
      false,
    );
    expect(isEmptyAccount({ starredAt: at, user: null })).toBe(false);
  });

  it("counts each account once in either, and gone accounts apart", () => {
    const at = "2026-12-20T00:00:00Z";
    const r = summarizeStars([
      { starredAt: at, user: user("2026-12-19T00:00:00Z", 0, 0, 0) },
      { starredAt: at, user: user("2026-12-19T00:00:00Z") },
      { starredAt: "2026-12-18T00:00:00Z", user: user("2019-01-01T00:00:00Z", 0, 0, 0) },
      { starredAt: at, user: null },
    ]);
    expect(r).toMatchObject({ sampled: 4, newAccounts: 2, emptyAccounts: 2, either: 3, gone: 1 });
    expect(r.from).toBe("2026-12-18T00:00:00.000Z");
  });

  it("gives no share for tiny samples", () => {
    const r = summarizeStars([{ starredAt: "2026-12-20T00:00:00Z", user: null }]);
    expect(share(1, r)).toBeNull();
  });

  it("never feeds a score, label, Call or flag", () => {
    for (const f of ["early.ts", "signals.ts", "guard.ts", "early.server.ts", "radar.server.ts"]) {
      expect(readFileSync(`src/lib/${f}`, "utf8")).not.toMatch(/starcheck|basic-checks/);
    }
  });
});

describe("basic checks", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  it("reads security policy, license, updates and last push", () => {
    const rows = basicChecks({
      details: {
        securityPolicy: true,
        securityPolicyOrg: true,
        dependabot: false,
        root: [{ path: "renovate.json", type: "file" }],
      },
      license: "MIT",
      pushedAt: "2026-12-20T00:00:00Z",
      now,
    });
    expect(rows.map((r) => [r.id, r.state])).toEqual([
      ["policy", "found"],
      ["license", "found"],
      ["updates", "found"],
      ["push", "found"],
    ]);
    expect(rows[0]?.value).toBe("Owner-wide default");
    expect(rows[3]?.value).toBe("4");
  });

  it("says unknown when nothing was read, never a fail", () => {
    const rows = basicChecks({ details: null, license: null, pushedAt: null, now });
    expect(rows.map((r) => r.state)).toEqual(["unknown", "none", "unknown", "unknown"]);
    expect(rows.every((r) => !/fail|bad|risk/i.test(r.value))).toBe(true);
  });
});

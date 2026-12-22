import { describe, expect, it } from "vitest";

import { MEMBER_TABLES } from "@/lib/my-data";
import { providerName, sameSubject, userinfoUrl } from "@/lib/github-name";
import { latestFunction, latestMigrationWith } from "./sql";

const fn = latestFunction("stamp_message_author") ?? "";
const table = latestMigrationWith("CREATE TABLE public.member_names") ?? "";

describe("GitHub names in discussions", () => {
  it("takes the name from the provider's answer, never an email", () => {
    expect(providerName({ name: " Ada Lovelace " })).toBe("Ada Lovelace");
    expect(providerName({ given_name: "Ada", family_name: "Lovelace" })).toBe("Ada Lovelace");
    expect(providerName({ name: "ada@example.com" })).toBeNull();
    expect(providerName({ email: "ada@example.com" })).toBeNull();
    expect(providerName({ name: "A\u0000da\n" })).toBe("Ada");
    expect(providerName({ name: "x".repeat(200) })).toHaveLength(60);
    expect(providerName(null)).toBeNull();
  });
  it("only accepts an answer about the member's own provider account", () => {
    expect(sameSubject({ sub: "user_1", name: "Ada" }, "user_1")).toBe(true);
    expect(sameSubject({ sub: "user_2", name: "Ada" }, "user_1")).toBe(false);
    expect(sameSubject({ name: "Ada" }, "")).toBe(false);
  });
  it("asks only the https issuer in the sign-in record", () => {
    expect(userinfoUrl("https://example.authkit.app")).toBe(
      "https://example.authkit.app/oauth2/userinfo",
    );
    expect(userinfoUrl("http://example.authkit.app")).toBeNull();
    expect(userinfoUrl(undefined)).toBeNull();
  });
  it("keeps Google first and falls back to the stored name before Member plus a code", () => {
    const google = fn.indexOf("(i.provider = 'google') DESC");
    const stored = fn.indexOf("public.member_names");
    const member = fn.indexOf("'Member ' ||");
    expect(google).toBeGreaterThan(0);
    expect(stored).toBeGreaterThan(google);
    expect(member).toBeGreaterThan(stored);
  });
  it("stores names where members cannot read or edit them", () => {
    expect(table).toMatch(/REVOKE ALL ON public\.member_names FROM public, anon, authenticated/);
    expect(table).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(table).not.toMatch(/CREATE POLICY[^;]*member_names/);
    expect(MEMBER_TABLES).toContain("member_names");
  });
});

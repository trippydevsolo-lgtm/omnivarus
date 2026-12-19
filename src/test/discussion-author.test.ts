import { describe, expect, it } from "vitest";
import { postErrorText } from "@/lib/posting";
import { latestFunction } from "./sql";

const fn = latestFunction("stamp_message_author") ?? "";

describe("discussion post author stamp", () => {
  it("reads the name and picture from the provider identity, not editable metadata", () => {
    expect(fn).toMatch(/auth\.identities/);
    expect(fn).not.toMatch(/user_metadata/);
  });
  it("never uses the email address for the name", () => {
    expect(fn).not.toMatch(/->>\s*'email'/);
    expect(fn).toMatch(/position\('@' IN nm\)/);
    expect(fn).toMatch(/'Member ' \|\|/);
  });
  it("keeps pictures only from Google and GitHub image hosts", () => {
    expect(fn).toMatch(/googleusercontent\\.com\|avatars\\.githubusercontent\\.com/);
  });
  it("caps posting at 5 a minute and 30 a day", () => {
    expect(fn).toMatch(/recent_minute >= 5/);
    expect(fn).toMatch(/recent_day >= 30/);
    expect(fn).toMatch(/SECURITY DEFINER/);
  });
  it("explains the limits in plain words", () => {
    expect(postErrorText({ message: "post_rate_minute" })).toContain("5 times a minute");
    expect(postErrorText({ message: "post_rate_day" })).toContain("30 posts");
    expect(postErrorText(new Error("network"))).toBe("Your post didn't send. Please try again.");
  });
});

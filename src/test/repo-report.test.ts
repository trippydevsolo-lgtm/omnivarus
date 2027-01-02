import { describe, expect, it } from "vitest";

import {
  APPEAL_PREFIX,
  MAX_REASON,
  buildReportEmail,
  readReason,
  storedReason,
} from "@/lib/repo-report";
import { reportInput } from "@/lib/repo-report.schema";

describe("repo reports", () => {
  it("stores an appeal with its prefix and reads it back", () => {
    const s = storedReason("false-positive", "  It's a real app  ");
    expect(s).toBe(`${APPEAL_PREFIX}It's a real app`);
    expect(readReason(s)).toEqual({ kind: "false-positive", text: "It's a real app" });
    expect(readReason("Looks like a lure")).toEqual({ kind: "problem", text: "Looks like a lure" });
    expect(storedReason("false-positive", "x".repeat(MAX_REASON)).length).toBeLessThanOrEqual(500);
  });

  it("rejects short, long or unknown input", () => {
    expect(() => reportInput.parse({ repoId: 1, reason: "a" })).toThrow();
    expect(() => reportInput.parse({ repoId: 1, reason: "x".repeat(MAX_REASON + 1) })).toThrow();
    expect(() => reportInput.parse({ repoId: 1, kind: "delete", reason: "hello" })).toThrow();
    expect(reportInput.parse({ repoId: 1, reason: "hello" }).kind).toBe("problem");
  });

  it("emails only the inbox, with no reporter identity, and escapes the reason", () => {
    const m = buildReportEmail({
      fullName: "acme/tool",
      kind: "false-positive",
      reason: "<script>x</script>\nline",
      flagged: true,
    });
    expect(m.to).toEqual(["trippydevsolo@gmail.com"]);
    expect(m.from).toContain("@omnivarus.dev");
    expect(m.subject).toBe("[Omnivarus] Flag appeal: acme/tool");
    expect(m.html).not.toContain("<script>");
    expect(m).not.toHaveProperty("reply_to");
    expect(m.text).toContain("https://omnivarus.dev/repo/acme/tool");
    expect(
      buildReportEmail({
        fullName: "bad name\r\nBcc: x",
        kind: "problem",
        reason: "r",
        flagged: false,
      }).subject,
    ).toBe("[Omnivarus] Repo report: unknown/repo");
  });
});

import { describe, expect, it } from "vitest";

import {
  buildContactEmail,
  CONTACT_TO,
  ContactLimiter,
  GLOBAL_PER_HOUR,
  LIMIT_PER_WINDOW,
  looksLikeBot,
  oneLine,
  safePath,
  tooManyLinks,
  WINDOW_MS,
} from "@/lib/contact";
import { contactInput } from "@/lib/contact.schema";

const base = contactInput.parse({
  name: "Ada",
  email: "ada@example.com",
  topic: "bug",
  message: "The screener <b>breaks</b> on page 3.",
  page: "/screener",
  elapsed: 9000,
});

describe("contact form", () => {
  it("only ever emails the Omnivarus inbox, with the sender as Reply-To", () => {
    const e = buildContactEmail({ ...base, email: "victim@example.com" });
    expect(e.to).toEqual([CONTACT_TO]);
    expect(e.reply_to).toBe("victim@example.com");
    expect(e.from).toContain("@omnivarus.dev");
  });
  it("escapes HTML and keeps header fields on one line", () => {
    const e = buildContactEmail({ ...base, name: "Eve\r\nBcc: x@y.z" });
    expect(e.html).not.toContain("<b>");
    expect(e.html).toContain("&lt;b&gt;");
    expect(e.subject).not.toMatch(/[\r\n]/);
    expect(oneLine("a\nb")).toBe("a b");
  });
  it("keeps only same-site paths", () => {
    expect(safePath("/repo/a/b")).toBe("/repo/a/b");
    expect(safePath("//evil.com")).toBe("");
    expect(safePath("https://evil.com")).toBe("");
  });
  it("rejects bad input", () => {
    expect(() => contactInput.parse({ ...base, email: "nope" })).toThrow();
    expect(() => contactInput.parse({ ...base, message: "hi" })).toThrow();
    expect(() => contactInput.parse({ ...base, topic: "other" })).toThrow();
  });
  it("spots bots and link spam", () => {
    expect(looksLikeBot({ website: "x", elapsed: 9000 })).toBe(true);
    expect(looksLikeBot({ website: "", elapsed: 500 })).toBe(true);
    expect(looksLikeBot({ website: "", elapsed: 9000 })).toBe(false);
    expect(tooManyLinks("https://a https://b https://c https://d https://e https://f")).toBe(true);
    expect(tooManyLinks("see https://omnivarus.dev/repo/a/b")).toBe(false);
  });
  it("limits each address and the whole worker", () => {
    const l = new ContactLimiter();
    for (let i = 0; i < LIMIT_PER_WINDOW; i++) expect(l.allow("1.1.1.1", i)).toBe(true);
    expect(l.allow("1.1.1.1", 10)).toBe(false);
    expect(l.allow("1.1.1.1", WINDOW_MS + 10)).toBe(true);
    const g = new ContactLimiter();
    for (let i = 0; i < GLOBAL_PER_HOUR; i++) expect(g.allow(`ip${i}`, i)).toBe(true);
    expect(g.allow("new", 100)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { buildForward, FORWARD_TO, shouldForward, verifySvix } from "@/lib/inbound-mail";

const secretBytes = new Uint8Array(24).map((_, i) => i + 1);
const secret = "whsec_" + btoa(String.fromCharCode(...secretBytes));

async function sign(id: string, ts: string, body: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${id}.${ts}.${body}`),
  );
  return "v1," + btoa(String.fromCharCode(...new Uint8Array(mac)));
}

describe("inbound mail", () => {
  it("accepts a correctly signed, fresh delivery", async () => {
    const body = '{"type":"email.received"}';
    const signature = await sign("msg_1", "1000", body);
    expect(
      await verifySvix(secret, { id: "msg_1", timestamp: "1000", signature }, body, 1010),
    ).toBe(true);
  });
  it("rejects a changed body, a missing header and an old timestamp", async () => {
    const body = '{"type":"email.received"}';
    const signature = await sign("msg_1", "1000", body);
    expect(
      await verifySvix(secret, { id: "msg_1", timestamp: "1000", signature }, body + " ", 1010),
    ).toBe(false);
    expect(await verifySvix(secret, { id: null, timestamp: "1000", signature }, body, 1010)).toBe(
      false,
    );
    expect(
      await verifySvix(secret, { id: "msg_1", timestamp: "1000", signature }, body, 1000 + 301),
    ).toBe(false);
  });
  it("forwards normal mail but keeps DMARC reports and our own mail out", () => {
    expect(shouldForward({ from: "Ann <ann@example.com>", to: ["security@omnivarus.dev"] })).toBe(
      true,
    );
    expect(shouldForward({ from: "noreply@google.com", to: ["dmarc@omnivarus.dev"] })).toBe(false);
    expect(
      shouldForward({ from: "Omnivarus <reports@omnivarus.dev>", to: ["legal@omnivarus.dev"] }),
    ).toBe(false);
  });
  it("sends the copy to Gmail with replies going to the sender", () => {
    const m = buildForward({
      from: "Ann <ann@example.com>",
      to: ["Privacy@Omnivarus.dev"],
      subject: "Delete my account",
      text: "Please",
      attachments: [{ filename: "id.pdf" }],
    });
    expect(m.to).toEqual([FORWARD_TO]);
    expect(m.reply_to).toBe("Ann <ann@example.com>");
    expect(m.subject).toBe("[privacy@omnivarus.dev] Delete my account");
    expect(m.text).toContain("id.pdf");
  });
  it("never passes an outside sender's HTML on", () => {
    const m = buildForward({
      from: "x@example.com",
      to: ["hello@omnivarus.dev"],
      subject: "Hi",
      html: '<p>Hello <a href="https://evil.example">click</a></p><script>alert(1)</script>',
    });
    expect(m).not.toHaveProperty("html");
    expect(m.text).toContain("Hello click");
    expect(m.text).not.toMatch(/<|alert\(1\)/);
  });
});

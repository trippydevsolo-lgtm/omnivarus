import { describe, expect, it } from "vitest";

import {
  buildDigestEmail,
  describeChange,
  DIGEST_MAX_ROWS,
  digestDue,
  signUnsubscribe,
  unsubscribeUrl,
  verifyUnsubscribe,
} from "@/lib/watchlist-digest";
import type { RepoChange } from "@/lib/watchlist-diff";

const change = (o: Partial<RepoChange> = {}): RepoChange => ({
  full_name: "acme/rocket",
  isNew: false,
  starsDelta: 120,
  momentumDelta: 2.5,
  labelFrom: "CLIMBING",
  labelTo: "BREAKOUT",
  earlyFrom: 60,
  earlyTo: 72,
  ...o,
});
const URL_ = "https://omnivarus.dev/unsubscribe?t=abc";

describe("digestDue", () => {
  const now = new Date("2026-12-21T08:00:00Z");
  it("is due with no earlier digest or a bad date", () => {
    expect(digestDue(null, now)).toBe(true);
    expect(digestDue("nope", now)).toBe(true);
  });
  it("waits 20 hours between digests", () => {
    expect(digestDue("2026-12-20T13:00:00Z", now)).toBe(false);
    expect(digestDue("2026-12-20T12:00:00Z", now)).toBe(true);
  });
});

describe("buildDigestEmail", () => {
  it("sends nothing when nothing moved, or only new repos were added", () => {
    expect(buildDigestEmail({ to: "a@b.co", changes: [], unsubscribeUrl: URL_ })).toBeNull();
    expect(
      buildDigestEmail({ to: "a@b.co", changes: [change({ isNew: true })], unsubscribeUrl: URL_ }),
    ).toBeNull();
  });

  it("comes from alerts@omnivarus.dev with one-click unsubscribe headers", () => {
    const m = buildDigestEmail({ to: "a@b.co", changes: [change()], unsubscribeUrl: URL_ })!;
    expect(m.from).toContain("alerts@omnivarus.dev");
    expect(m.to).toEqual(["a@b.co"]);
    expect(m.headers["List-Unsubscribe"]).toBe(`<${URL_}>`);
    expect(m.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(m.subject).toBe("Omnivarus: 1 watched repo changed signal");
    expect(m.text).toContain("Climbing → Breakout");
    expect(m.text).toContain("https://omnivarus.dev/repo/acme/rocket");
    expect(m.text).toContain("not advice");
  });

  it("escapes repo names in the HTML", () => {
    const m = buildDigestEmail({
      to: "a@b.co",
      changes: [change({ full_name: "x/<script>" })],
      unsubscribeUrl: URL_,
    })!;
    expect(m.html).not.toContain("<script>");
  });

  it("caps the list and points to the Watchlist for the rest", () => {
    const many = Array.from({ length: DIGEST_MAX_ROWS + 3 }, (_, i) =>
      change({ full_name: `o/r${i}`, labelFrom: "STEADY", labelTo: "STEADY" }),
    );
    const m = buildDigestEmail({ to: "a@b.co", changes: many, unsubscribeUrl: URL_ })!;
    expect(m.subject).toBe(`Omnivarus: ${DIGEST_MAX_ROWS + 3} watched repos moved`);
    expect(m.text).toContain("And 3 more");
    expect(m.text).not.toContain(`o/r${DIGEST_MAX_ROWS}:`);
  });
});

describe("describeChange", () => {
  it("names flags and Early Signal states plainly", () => {
    expect(
      describeChange(change({ labelTo: "FLAGGED", starsDelta: 0, momentumDelta: 0, earlyTo: 60 })),
    ).toBe("Climbing → Malware-flagged");
    expect(
      describeChange(
        change({
          labelFrom: "STEADY",
          labelTo: "STEADY",
          starsDelta: -4,
          momentumDelta: 0,
          earlyTo: null,
        }),
      ),
    ).toBe("-4 stars · Early Signal warming up again");
  });
});

describe("unsubscribe tokens", () => {
  const secret = "test-secret-not-real";
  it("round-trips and builds the link", async () => {
    const t = await signUnsubscribe("user-1", "nonce-1", secret);
    expect(await verifyUnsubscribe(t, secret)).toEqual({ userId: "user-1", nonce: "nonce-1" });
    expect(unsubscribeUrl(t)).toMatch(/^https:\/\/omnivarus\.dev\/unsubscribe\?t=/);
  });
  it("rejects tampering, another secret and junk", async () => {
    const t = await signUnsubscribe("user-1", "nonce-1", secret);
    const [p, s] = t.split(".");
    const forged = `${btoa("user-2.nonce-1").replace(/=+$/, "")}.${s}`;
    expect(await verifyUnsubscribe(forged, secret)).toBeNull();
    expect(await verifyUnsubscribe(`${p}.${s}x`, secret)).toBeNull();
    expect(await verifyUnsubscribe(t, "other")).toBeNull();
    expect(await verifyUnsubscribe("junk", secret)).toBeNull();
    expect(await verifyUnsubscribe(t, "")).toBeNull();
  });
  it("refuses to sign without a secret", async () => {
    await expect(signUnsubscribe("u", "n", "")).rejects.toThrow();
  });
});

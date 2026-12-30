import { describe, expect, it } from "vitest";

import {
  MAX_POSTS_PER_RUN,
  alertHooks,
  breakoutEvents,
  callEvents,
  eventText,
  plan,
  runMessages,
  validWebhook,
  type AlertCall,
  type AlertEvent,
} from "@/lib/discord-alerts";

const call = (over: Partial<AlertCall> = {}): AlertCall => ({
  id: 1,
  full_name: "acme/rocket",
  called_at: "2026-12-21T10:00:00Z",
  score: 74,
  confidence: 66,
  stars_at_call: 500,
  stars_7d: null,
  checked_7d_at: null,
  stars_30d: null,
  checked_30d_at: null,
  ...over,
});

describe("discord alerts", () => {
  it("accepts only Discord channel webhooks", () => {
    expect(validWebhook("https://discord.com/api/webhooks/123/abc-DEF_9")).toBe(true);
    expect(validWebhook("https://discordapp.com/api/webhooks/123/abc")).toBe(true);
    expect(validWebhook("https://evil.example/api/webhooks/123/abc")).toBe(false);
    expect(validWebhook("http://discord.com/api/webhooks/123/abc")).toBe(false);
    expect(validWebhook(undefined)).toBe(false);
  });

  it("posts a new Call once, then its grades once each", () => {
    const c = call();
    const first = callEvents([c], "2026-12-21T09:00:00Z");
    expect(first.events.map((e) => e.kind)).toEqual(["call"]);
    expect(callEvents([c], first.cursor).events).toEqual([]);
    const graded = call({ stars_7d: 600, checked_7d_at: "2026-12-28T10:00:00Z" });
    const second = callEvents([graded], first.cursor);
    expect(second.events.map((e) => e.kind)).toEqual(["grade7"]);
    expect(callEvents([graded], second.cursor).events).toEqual([]);
  });

  it("reads hits and misses with the site's thresholds", () => {
    const hit = eventText({ kind: "grade7", call: call({ stars_7d: 550 }) });
    expect(hit).toContain("Hit at 7 days");
    const miss = eventText({ kind: "grade30", call: call({ stars_30d: 600 }) });
    expect(miss).toContain("Miss at 30 days");
    expect(miss).toContain("needs 25%");
  });

  it("posts a Breakout once while it stays up, and again after a week away", () => {
    const now = Date.parse("2026-12-21T10:00:00Z");
    const r = { full_name: "acme/rocket", stars: 900, v24h: 12, v24h_measured: true };
    const a = breakoutEvents([r], {}, now);
    expect(a.events).toHaveLength(1);
    const b = breakoutEvents([r], a.breakouts, now + 3_600_000);
    expect(b.events).toHaveLength(0);
    const gone = breakoutEvents([], b.breakouts, now + 2 * 3_600_000);
    const back = breakoutEvents([r], gone.breakouts, now + 9 * 86_400_000);
    expect(back.events).toHaveLength(1);
  });

  it("caps posts per run with one summary line", () => {
    const events = Array.from({ length: 9 }, (_, i) => ({
      kind: "call" as const,
      call: call({ id: i }),
    }));
    const msgs = runMessages(events);
    expect(msgs).toHaveLength(MAX_POSTS_PER_RUN + 1);
    expect(msgs.at(-1)).toContain("4 more");
  });

  it("escapes markdown in repo names so a name can't hide the post", () => {
    expect(eventText({ kind: "call", call: call({ full_name: "a/__x__" }) })).toContain(
      "a/\\_\\_x\\_\\_",
    );
  });

  describe("separate Calls and Breakouts channels", () => {
    const SHARED = "https://discord.com/api/webhooks/9/shared";
    const CALLS = "https://discord.com/api/webhooks/1/calls";
    const BREAK = "https://discord.com/api/webhooks/2/breakouts";
    const brk = (i: number): AlertEvent => ({
      kind: "breakout",
      repo: { full_name: `b/r${i}`, stars: 900, v24h: 12, v24h_measured: true },
    });
    const callEv = (i: number): AlertEvent => ({ kind: "call", call: call({ id: i }) });

    it("uses each channel's own webhook, and the older one for whichever is missing", () => {
      expect(alertHooks({ DISCORD_ALERTS_WEBHOOK_URL: SHARED })).toEqual({
        calls: SHARED,
        breakouts: SHARED,
      });
      expect(
        alertHooks({ DISCORD_ALERTS_WEBHOOK_URL: SHARED, DISCORD_CALLS_WEBHOOK_URL: CALLS }),
      ).toEqual({ calls: CALLS, breakouts: SHARED });
      expect(
        alertHooks({
          DISCORD_CALLS_WEBHOOK_URL: CALLS,
          DISCORD_BREAKOUTS_WEBHOOK_URL: " " + BREAK,
        }),
      ).toEqual({ calls: CALLS, breakouts: BREAK });
      expect(alertHooks({ DISCORD_CALLS_WEBHOOK_URL: "https://evil.example/x" })).toEqual({
        calls: null,
        breakouts: null,
      });
    });

    it("gives Breakouts their own cap, so they never crowd out Calls", () => {
      const events = [callEv(1), callEv(2), ...Array.from({ length: 8 }, (_, i) => brk(i))];
      const out = plan(events, { calls: CALLS, breakouts: BREAK });
      expect(out.map((o) => o.url)).toEqual([CALLS, BREAK]);
      expect(out[0]!.messages).toHaveLength(2);
      expect(out[0]!.messages.every((m) => m.includes("New Call"))).toBe(true);
      expect(out[1]!.messages).toHaveLength(MAX_POSTS_PER_RUN + 1);
      expect(out[1]!.messages.at(-1)).toContain("3 more");
      expect(out[1]!.messages.at(-1)).toContain("/screener");
      expect(out[1]!.messages.at(-1)).not.toContain("/calls");
    });

    it("keeps one combined list, Calls first, while both share one webhook", () => {
      const out = plan([brk(1), callEv(1)], { calls: SHARED, breakouts: SHARED });
      expect(out).toHaveLength(1);
      expect(out[0]!.messages[0]).toContain("New Call");
    });

    it("drops a channel's posts when it has no webhook", () => {
      expect(plan([callEv(1), brk(1)], { calls: CALLS, breakouts: null })).toEqual([
        { url: CALLS, messages: [expect.stringContaining("New Call")] },
      ]);
      expect(plan([], { calls: CALLS, breakouts: BREAK })).toEqual([]);
    });
  });
});

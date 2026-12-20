import { describe, expect, it } from "vitest";

import {
  MAX_POSTS_PER_RUN,
  breakoutEvents,
  callEvents,
  eventText,
  runMessages,
  validWebhook,
  type AlertCall,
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
});

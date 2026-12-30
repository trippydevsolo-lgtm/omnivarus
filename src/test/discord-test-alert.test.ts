import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetTestAlertCooldown, sendTestAlert } from "@/lib/discord-alerts.server";

const HOOK = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz";

describe("Discord test alert", () => {
  beforeEach(() => {
    resetTestAlertCooldown();
    vi.stubEnv("DISCORD_ALERTS_WEBHOOK_URL", HOOK);
    // Start every test from "only the older webhook is set", whatever secrets the machine has.
    vi.stubEnv("DISCORD_CALLS_WEBHOOK_URL", "");
    vi.stubEnv("DISCORD_BREAKOUTS_WEBHOOK_URL", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends one labelled line with no pings, then waits a minute", async () => {
    const fetchMock = vi.fn(
      async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const t = Date.UTC(2026, 11, 23, 4, 0);
    expect((await sendTestAlert("calls", t)).result).toBe("sent");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(init.body)) as { content: string; allowed_mentions: unknown };
    expect(body.content).toMatch(/^🧪 TEST/);
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(await sendTestAlert("calls", t + 30_000)).toEqual({
      result: "too soon",
      retryInSeconds: 30,
    });
    expect((await sendTestAlert("calls", t + 61_000)).result).toBe("sent");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends nothing without a webhook", async () => {
    vi.stubEnv("DISCORD_ALERTS_WEBHOOK_URL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendTestAlert()).toEqual({ result: "no webhook" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports when Discord refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no", { status: 404 })),
    );
    expect(await sendTestAlert()).toEqual({ result: "discord refused" });
  });

  it("tests each channel on its own webhook and cool-down", async () => {
    const CALLS = "https://discord.com/api/webhooks/1/calls";
    const BREAK = "https://discord.com/api/webhooks/2/breakouts";
    vi.stubEnv("DISCORD_ALERTS_WEBHOOK_URL", "");
    vi.stubEnv("DISCORD_CALLS_WEBHOOK_URL", CALLS);
    vi.stubEnv("DISCORD_BREAKOUTS_WEBHOOK_URL", BREAK);
    const fetchMock = vi.fn(
      async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const t = Date.UTC(2026, 11, 30, 8, 0);
    expect(await sendTestAlert("calls", t)).toMatchObject({ result: "sent", shared: false });
    expect(await sendTestAlert("breakouts", t + 1_000)).toMatchObject({ result: "sent" });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([CALLS, BREAK]);
    expect(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body)).toContain("TEST Breakouts");
  });

  it("says when both channels still share the older webhook", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    expect(await sendTestAlert("breakouts")).toMatchObject({ result: "sent", shared: true });
  });
});

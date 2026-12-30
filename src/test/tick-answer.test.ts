import { describe, expect, it, vi } from "vitest";

import { answerTickQuickly, findWaitUntil } from "@/lib/tick-answer";

const later = (ms: number, r: Response) =>
  new Promise<Response>((ok) => setTimeout(() => ok(r), ms));

describe("tick job answers the scheduler before its 5s limit", () => {
  it("returns a quick answer as it is, such as a 401", async () => {
    const waitUntil = vi.fn();
    const res = await answerTickQuickly(
      later(5, new Response("no", { status: 401 })),
      waitUntil,
      50,
    );
    expect(res.status).toBe(401);
    expect(waitUntil).not.toHaveBeenCalled();
  });
  it("answers 202 for a slow run and keeps the run going in the background", async () => {
    const waitUntil = vi.fn();
    const run = later(120, Response.json({ ok: true }));
    const res = await answerTickQuickly(run, waitUntil, 20);
    expect(res.status).toBe(202);
    expect(waitUntil).toHaveBeenCalledTimes(1);
    await expect(waitUntil.mock.calls[0]?.[0]).resolves.toBeDefined();
  });
  it("waits for the run where the host cannot keep it going", async () => {
    const res = await answerTickQuickly(later(30, Response.json({ ok: true })), undefined, 5);
    expect(res.status).toBe(200);
  });
});

describe("findWaitUntil", () => {
  it("uses the worker context when the entry gets one", () => {
    const calls: unknown[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => void calls.push(p) };
    const w = findWaitUntil(new Request("https://x.test/"), ctx);
    w?.(Promise.resolve(1));
    expect(calls).toHaveLength(1);
  });
  it("falls back to request.waitUntil, which is how the host passes it", () => {
    const calls: unknown[] = [];
    const req = Object.assign(new Request("https://x.test/"), {
      waitUntil: (p: Promise<unknown>) => void calls.push(p),
    });
    findWaitUntil(req, undefined)?.(Promise.resolve(1));
    expect(calls).toHaveLength(1);
  });
  it("falls back to request.runtime.cloudflare.context", () => {
    const calls: unknown[] = [];
    const context = { waitUntil: (p: Promise<unknown>) => void calls.push(p) };
    const req = Object.assign(new Request("https://x.test/"), {
      runtime: { cloudflare: { context } },
    });
    findWaitUntil(req, undefined)?.(Promise.resolve(1));
    expect(calls).toHaveLength(1);
  });
  it("returns undefined when the host offers nothing", () => {
    expect(findWaitUntil(new Request("https://x.test/"), undefined)).toBeUndefined();
  });
});

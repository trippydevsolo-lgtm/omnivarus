import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DAILY_CACHE_CONTROL,
  HOURLY_CACHE_CONTROL,
  NO_STORE_CACHE_CONTROL,
} from "@/lib/http-cache";
import { SITEMAP_CACHE_CONTROL } from "@/lib/sitemap";

vi.mock("@/lib/public-api.server", () => ({
  apiLoadSignals: vi.fn(async () => []),
  apiLoadRepo: vi.fn(async () => null),
}));

vi.mock("@/lib/calls-ledger.server", () => ({
  loadCallRecords: vi.fn(async () => []),
}));

const dbState = vi.hoisted(() => ({
  error: null as { message: string } | null,
}));

vi.mock("@/lib/radar.server", () => {
  const result = () => ({
    data: dbState.error ? null : ([] as unknown[]),
    error: dbState.error,
    count: dbState.error ? null : 0,
  });
  const q: Record<string, unknown> = {};
  const chain = () => q;
  for (const m of [
    "select",
    "eq",
    "not",
    "or",
    "gt",
    "gte",
    "order",
    "limit",
    "ilike",
    "in",
    "lt",
  ]) {
    q[m] = chain;
  }
  q["then"] = (
    resolve: (v: ReturnType<typeof result>) => unknown,
    reject?: (e: unknown) => unknown,
  ) => Promise.resolve(result()).then(resolve, reject);
  q["maybeSingle"] = async () => ({ data: null, error: dbState.error });
  return {
    publicDb: () => ({
      from: () => q,
      rpc: async () => result(),
    }),
    withSparks: async (rows: unknown[]) => {
      if (dbState.error) throw new Error(dbState.error.message);
      return rows;
    },
  };
});

vi.mock("@/lib/og-image.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/og-image.server")>();
  return {
    ...actual,
    svgToPng: vi.fn(async () => new Uint8Array([137, 80, 78, 71])),
  };
});

vi.mock("@/lib/early.server", () => ({
  READING_PARTS: 8,
  runJob: vi.fn(),
  loadCall: vi.fn(async () => null),
}));

vi.mock("@/lib/sentry-cron", () => ({
  runTickWithHourlyCheckIn: vi.fn(),
}));

vi.mock("@/lib/snapshot-refresh.server", () => ({
  refreshSnapshots: vi.fn(),
}));

vi.mock("@/lib/live.server", () => ({
  broadcastLive: vi.fn(),
}));

const { Route: signalsRoute } = await import("@/routes/api.public.v1.signals");
const { Route: callsJsonRoute } = await import("@/routes/api.public.calls[.]json");
const { Route: badgeRoute } = await import("@/routes/api.public.badge.$owner.$name");
const { Route: ogHomeRoute } = await import("@/routes/api.public.og.home");
const { Route: ogCallRoute } = await import("@/routes/api.public.og.call.$n");
const { Route: changelogFeedRoute } = await import("@/routes/feeds.changelog[.]xml");
const { Route: tickRoute } = await import("@/routes/api.public.jobs.tick");
const { Route: inboundRoute } = await import("@/routes/api.public.inbound-email");
const { Route: v1CallsRoute } = await import("@/routes/api.public.v1.calls");
const { Route: screenerCsvRoute } = await import("@/routes/api.public.screener[.]csv");
const { Route: callsFeedRoute } = await import("@/routes/feeds.calls[.]xml");

type Handler = (ctx: {
  request: Request;
  params?: Record<string, string>;
}) => Response | Promise<Response>;

function handler(route: { options: unknown }, method: "GET" | "POST"): Handler {
  const server = (route.options as { server?: { handlers?: Record<string, Handler> } }).server;
  const fn = server?.handlers?.[method];
  if (!fn) throw new Error(`missing ${method} handler`);
  return fn;
}

const req = (path: string, init?: RequestInit) => new Request(`https://omnivarus.dev${path}`, init);

beforeEach(async () => {
  dbState.error = null;
  delete process.env["RESEND_WEBHOOK_SECRET"];
  process.env["LOVABLE_CRON_SECRET"] = "test-cron-secret";
  const { publicApiCache } = await import("@/lib/memo-cache");
  publicApiCache.clear();
});

describe("public read-only GET cache headers", () => {
  it("caches hourly API signals for five minutes with stale reuse", async () => {
    const res = await handler(
      signalsRoute,
      "GET",
    )({
      request: req("/api/public/v1/signals"),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(HOURLY_CACHE_CONTROL);
    expect(res.headers.get("vary")).toBeNull();
  });

  it("caches the daily Calls JSON export for one hour", async () => {
    const res = await handler(
      callsJsonRoute,
      "GET",
    )({
      request: req("/api/public/calls.json"),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(DAILY_CACHE_CONTROL);
    expect(res.headers.get("vary")).toBeNull();
  });

  it("caches the v1 Calls file for one hour", async () => {
    const res = await handler(
      v1CallsRoute,
      "GET",
    )({
      request: req("/api/public/v1/calls"),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(DAILY_CACHE_CONTROL);
  });

  it("caches a README badge from hourly readings", async () => {
    const res = await handler(
      badgeRoute,
      "GET",
    )({
      request: req("/api/public/badge/acme/rocket"),
      params: { owner: "acme", name: "rocket" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(HOURLY_CACHE_CONTROL);
  });

  it("caches the home preview picture from hourly counts", async () => {
    const res = await handler(
      ogHomeRoute,
      "GET",
    )({
      request: req("/api/public/og/home"),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe(HOURLY_CACHE_CONTROL);
  });

  it("caches the changelog RSS for one hour", async () => {
    const res = await handler(
      changelogFeedRoute,
      "GET",
    )({
      request: req("/feeds/changelog.xml"),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(DAILY_CACHE_CONTROL);
  });

  it("keeps the existing sitemap cache header", () => {
    expect(SITEMAP_CACHE_CONTROL).toBe("public, max-age=3600");
  });
});

describe("errors and private routes stay uncached", () => {
  it("does not store an unknown-sector API error", async () => {
    const res = await handler(
      signalsRoute,
      "GET",
    )({
      request: req("/api/public/v1/signals?sector=NotASector"),
    });
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store a missing Call preview", async () => {
    const res = await handler(
      ogCallRoute,
      "GET",
    )({
      request: req("/api/public/og/call/0"),
      params: { n: "0" },
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store a Calls export failure", async () => {
    const { publicApiCache } = await import("@/lib/memo-cache");
    publicApiCache.clear();
    const { loadCallRecords } = await import("@/lib/calls-ledger.server");
    vi.mocked(loadCallRecords).mockRejectedValueOnce(new Error("down"));
    const res = await handler(
      callsJsonRoute,
      "GET",
    )({
      request: req("/api/public/calls.json"),
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store the job tick", async () => {
    const res = await handler(
      tickRoute,
      "POST",
    )({
      request: req("/api/public/jobs/tick", { method: "POST" }),
    });
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store the inbound-mail webhook", async () => {
    const res = await handler(
      inboundRoute,
      "POST",
    )({
      request: req("/api/public/inbound-email", { method: "POST", body: "{}" }),
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store a screener CSV rate-limit refusal", async () => {
    const csv = handler(screenerCsvRoute, "GET");
    const csvReq = () =>
      req("/api/public/screener.csv", { headers: { "cf-connecting-ip": "203.0.113.9" } });
    let last = await csv({ request: csvReq() });
    for (let i = 0; i < 40 && last.status !== 429; i++) {
      last = await csv({ request: csvReq() });
    }
    expect(last.status).toBe(429);
    expect(last.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store a badge read when the catalogue query fails", async () => {
    dbState.error = { message: "catalogue unavailable" };
    const res = await handler(
      badgeRoute,
      "GET",
    )({
      request: req("/api/public/badge/acme/rocket"),
      params: { owner: "acme", name: "rocket" },
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    const { publicApiCache } = await import("@/lib/memo-cache");
    expect(publicApiCache.size()).toBe(0);
  });

  it("does not store a home preview when the count query fails", async () => {
    dbState.error = { message: "catalogue unavailable" };
    const res = await handler(
      ogHomeRoute,
      "GET",
    )({
      request: req("/api/public/og/home"),
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("does not store a Calls feed when the calls query fails", async () => {
    dbState.error = { message: "calls unavailable" };
    const res = await handler(
      callsFeedRoute,
      "GET",
    )({
      request: req("/feeds/calls.xml"),
    });
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });

  it("keeps the profile export on a signed-in POST, never a public GET", () => {
    const src = readFileSync(join(process.cwd(), "src/lib/my-data.functions.ts"), "utf8");
    expect(src).toContain('createServerFn({ method: "POST" })');
    expect(src).toContain("requireSupabaseAuth");
    expect(src).not.toMatch(/method:\s*"GET"/);
  });
});

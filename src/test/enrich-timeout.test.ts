import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ENRICH_BUDGET_MS, ENRICH_LIMIT, ENRICH_REPO_MS, ENRICH_WIDTH } from "@/lib/early.server";
import { reportError } from "@/lib/sentry";

type Candidate = {
  id: number;
  full_name: string;
  owner: string;
  repo_created_at: string;
  ext_at: string | null;
  early_days: number;
  early_score: number | null;
  momentum: number;
  stars: number;
};

const hangRepo: Candidate = {
  id: 1,
  full_name: "hang/slow",
  owner: "hang",
  repo_created_at: "2026-01-01T00:00:00Z",
  ext_at: null,
  early_days: 14,
  early_score: 95,
  momentum: 40,
  stars: 80,
};

const others: Candidate[] = [
  {
    id: 2,
    full_name: "ok/alpha",
    owner: "ok",
    repo_created_at: "2026-01-01T00:00:00Z",
    ext_at: null,
    early_days: 14,
    early_score: 90,
    momentum: 30,
    stars: 70,
  },
  {
    id: 3,
    full_name: "ok/beta",
    owner: "ok",
    repo_created_at: "2026-01-01T00:00:00Z",
    ext_at: null,
    early_days: 14,
    early_score: 80,
    momentum: 20,
    stars: 60,
  },
  {
    id: 4,
    full_name: "ok/gamma",
    owner: "ok",
    repo_created_at: "2026-01-01T00:00:00Z",
    ext_at: null,
    early_days: 14,
    early_score: 70,
    momentum: 10,
    stars: 50,
  },
];

const state = vi.hoisted(() => ({
  claims: [] as string[],
  updated: [] as { id: number; ext_at: string }[],
  hangSignals: [] as AbortSignal[],
  hangAll: false,
  candidates: [
    {
      id: 1,
      full_name: "hang/slow",
      owner: "hang",
      repo_created_at: "2026-01-01T00:00:00Z",
      ext_at: null,
      early_days: 14,
      early_score: 95,
      momentum: 40,
      stars: 80,
    },
    {
      id: 2,
      full_name: "ok/alpha",
      owner: "ok",
      repo_created_at: "2026-01-01T00:00:00Z",
      ext_at: null,
      early_days: 14,
      early_score: 90,
      momentum: 30,
      stars: 70,
    },
    {
      id: 3,
      full_name: "ok/beta",
      owner: "ok",
      repo_created_at: "2026-01-01T00:00:00Z",
      ext_at: null,
      early_days: 14,
      early_score: 80,
      momentum: 20,
      stars: 60,
    },
    {
      id: 4,
      full_name: "ok/gamma",
      owner: "ok",
      repo_created_at: "2026-01-01T00:00:00Z",
      ext_at: null,
      early_days: 14,
      early_score: 70,
      momentum: 10,
      stars: 50,
    },
  ],
}));

const ghMock = vi.hoisted(() =>
  vi.fn(async (path: string, _post?: unknown, signal?: AbortSignal) => {
    const hang = state.hangAll || path.includes("hang/slow") || path.includes('"hang"');
    if (hang) {
      if (signal) state.hangSignals.push(signal);
      return await new Promise(() => undefined);
    }
    if (path === "/graphql") return { data: {} };
    if (path.includes("/events") || path.includes("/commits")) return [];
    return null;
  }),
);

vi.mock("@/lib/radar.server", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/radar.server")>();
  return { ...orig, gh: ghMock };
});

const sentry = vi.hoisted(() => ({ reportError: vi.fn(), flushReports: vi.fn() }));
vi.mock("@/lib/sentry", () => sentry);

vi.mock("@/integrations/supabase/client.server", () => {
  const reposQuery = () => {
    const q: Record<string, unknown> = {};
    const self = () => q;
    for (const method of ["select", "eq", "or", "gte", "order"]) q[method] = vi.fn(self);
    q["limit"] = vi.fn(async () => ({ data: state.candidates, error: null }));
    q["update"] = vi.fn((payload: { ext_at: string }) => ({
      eq: vi.fn(async (_col: string, id: number) => {
        state.updated.push({ id, ext_at: payload.ext_at });
        return { error: null };
      }),
    }));
    q["then"] = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data: state.candidates, error: null }).then(resolve, reject);
    return q;
  };
  const jobState = () => {
    const q: Record<string, unknown> = {};
    const self = () => q;
    for (const method of ["select", "eq"]) q[method] = vi.fn(self);
    q["maybeSingle"] = vi.fn(async () => ({ data: null, error: null }));
    return q;
  };
  return {
    supabaseAdmin: {
      rpc: vi.fn(async (name: string, args?: { job?: string }) => {
        if (name === "claim_job" && args?.job) state.claims.push(args.job);
        return { data: true, error: null };
      }),
      from: vi.fn((table: string) => (table === "job_state" ? jobState() : reposQuery())),
    },
  };
});

describe("hourly enrich timeout", () => {
  beforeEach(() => {
    state.claims = [];
    state.updated = [];
    state.hangSignals = [];
    state.hangAll = false;
    ghMock.mockClear();
    sentry.reportError.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const href = String(input);
        let parsed: URL;
        try {
          parsed = new URL(href);
        } catch {
          throw new Error(`unexpected fetch ${href}`);
        }
        if (parsed.hostname === "hn.algolia.com") {
          const query = parsed.searchParams.get("query") ?? "";
          if (state.hangAll || query.includes("hang/slow")) {
            return await new Promise(() => undefined);
          }
          return { ok: true, json: async () => ({ hits: [] }) };
        }
        throw new Error(`unexpected fetch ${href}`);
      }),
    );
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("cuts off a hanging repo at the per-repo limit and still finishes the rest", async () => {
    expect(ENRICH_LIMIT).toBe(4);
    expect(ENRICH_WIDTH).toBe(2);
    const { enrich } = await import("@/lib/early.server");
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(ENRICH_REPO_MS);
    const done = await pending;

    expect(done).toBe(3);
    expect(state.updated.map((u) => u.id).sort((a, b) => a - b)).toEqual([2, 3, 4]);
    expect(state.updated.some((u) => u.id === hangRepo.id)).toBe(false);
    expect(state.hangSignals.length).toBeGreaterThan(0);
    expect(state.hangSignals.every((s) => s.aborted)).toBe(true);
    expect(state.claims).toContain("enrich");
    expect(state.claims).toContain("enrich:done");
    expect(console.log).toHaveBeenCalledWith("[job] enrich done: 3 of 4, skipped 1");
    expect(console.log).toHaveBeenCalledWith(
      expect.stringMatching(/^\[job] enrich hang\/slow \d+ms$/),
    );
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it("still starts the second pair after a 3 s first wave, inside the 5 s budget", async () => {
    expect(ENRICH_BUDGET_MS).toBe(5000);
    expect(ENRICH_REPO_MS).toBe(3000);
    const { enrich } = await import("@/lib/early.server");
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(ENRICH_REPO_MS);
    expect(await pending).toBe(3);
    expect(state.updated.map((u) => u.id).sort((a, b) => a - b)).toEqual([2, 3, 4]);
  });

  it("reports once to Sentry when every picked repo times out, and still writes enrich:done", async () => {
    state.hangAll = true;
    const { enrich } = await import("@/lib/early.server");
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(ENRICH_REPO_MS * 2);
    expect(await pending).toBe(0);
    expect(state.updated).toEqual([]);
    expect(state.claims).toContain("enrich:done");
    expect(console.log).toHaveBeenCalledWith("[job] enrich done: 0 of 4, skipped 4");
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "enrich finished 0 of 4, all timed out or failed",
      }),
      expect.objectContaining({ where: "job:enrich" }),
    );
  });
});

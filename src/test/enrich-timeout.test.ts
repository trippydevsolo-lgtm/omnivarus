import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ENRICH_DEADLINE_MS,
  ENRICH_LIMIT,
  ENRICH_MIN_REMAINING_MS,
  ENRICH_REPO_MS,
  ENRICH_WIDTH,
  enrichCanStart,
  enrichRepoTimeoutMs,
} from "@/lib/early.server";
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

const lateHangCandidates: Candidate[] = [
  { ...others[0]!, early_score: 95, momentum: 40, stars: 80 },
  { ...others[1]!, early_score: 90, momentum: 30, stars: 70 },
  { ...others[2]!, early_score: 80, momentum: 20, stars: 60 },
  { ...hangRepo, early_score: 10, momentum: 1, stars: 5 },
];

const state = vi.hoisted(() => ({
  claims: [] as string[],
  updated: [] as { id: number; ext_at: string }[],
  hangSignals: [] as AbortSignal[],
  hangAll: false,
  hangNames: ["hang/slow"] as string[],
  delayMs: 0,
  delayNames: [] as string[],
  queryDelayMs: 0,
  started: [] as { name: string; at: number }[],
  abortedAt: [] as { name: string; at: number }[],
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
  ] as Candidate[],
}));

function repoFromPath(path: string): string | null {
  const match = path.match(/\/repos\/([^/]+\/[^/?]+)/);
  return match?.[1] ?? null;
}

function isHang(path: string, query = ""): boolean {
  if (state.hangAll) return true;
  return state.hangNames.some(
    (name) =>
      path.includes(name) || query.includes(name) || path.includes(`"${name.split("/")[0]}"`),
  );
}

const ghMock = vi.hoisted(() =>
  vi.fn(async (path: string, _post?: unknown, signal?: AbortSignal) => {
    const name = repoFromPath(path);
    if (name && path.includes("/events") && !state.started.some((s) => s.name === name)) {
      state.started.push({ name, at: Date.now() });
    }
    const hang = isHang(path);
    if (hang) {
      if (signal) {
        state.hangSignals.push(signal);
        signal.addEventListener(
          "abort",
          () => {
            if (name) state.abortedAt.push({ name, at: Date.now() });
          },
          { once: true },
        );
      }
      return await new Promise(() => undefined);
    }
    if (
      state.delayMs > 0 &&
      path.includes("/events") &&
      name &&
      (state.delayNames.length === 0 || state.delayNames.includes(name))
    ) {
      await new Promise((resolve) => setTimeout(resolve, state.delayMs));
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
    q["limit"] = vi.fn(async () => {
      if (state.queryDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, state.queryDelayMs));
      }
      return { data: state.candidates, error: null };
    });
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
    state.hangNames = ["hang/slow"];
    state.delayMs = 0;
    state.delayNames = [];
    state.queryDelayMs = 0;
    state.started = [];
    state.abortedAt = [];
    state.candidates = [hangRepo, ...others];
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
          if (isHang("", query)) {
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
    expect(ENRICH_WIDTH).toBe(4);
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

  it("starts all four repos at once", async () => {
    expect(ENRICH_WIDTH).toBe(ENRICH_LIMIT);
    const { enrich } = await import("@/lib/early.server");
    const started = Date.now();
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(ENRICH_REPO_MS);
    expect(await pending).toBe(3);
    expect(state.started.map((s) => s.name).sort()).toEqual([
      "hang/slow",
      "ok/alpha",
      "ok/beta",
      "ok/gamma",
    ]);
    expect(state.started.every((s) => s.at === started)).toBe(true);
  });

  it("saves all four when the pick takes 1 s and each repo takes 2.5 s (27 Dec 17:25 run)", async () => {
    // With two at a time, the second pair could not start (0.5 s left), so only 2 of 4 were saved.
    state.hangNames = [];
    state.queryDelayMs = 1000;
    state.delayMs = 2500;
    state.delayNames = [];
    const { enrich } = await import("@/lib/early.server");
    const started = Date.now();
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(3500);
    expect(await pending).toBe(4);
    expect(Date.now() - started).toBeLessThanOrEqual(ENRICH_DEADLINE_MS);
    expect(state.updated.map((u) => u.id).sort((x, y) => x - y)).toEqual([1, 2, 3, 4]);
    expect(state.claims).toContain("enrich:done");
    expect(console.log).toHaveBeenCalledWith("[job] enrich done: 4 of 4, skipped 0");
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it("reports once to Sentry when every picked repo times out, and still writes enrich:done", async () => {
    state.hangAll = true;
    const { enrich } = await import("@/lib/early.server");
    const started = Date.now();
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(ENRICH_DEADLINE_MS);
    expect(await pending).toBe(0);
    expect(Date.now() - started).toBeLessThanOrEqual(ENRICH_DEADLINE_MS);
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

  it("cuts off a hanging repo beside slow ones so enrich:done still lands before the deadline", async () => {
    state.candidates = lateHangCandidates;
    state.delayMs = 2500;
    state.delayNames = ["ok/alpha", "ok/beta"];
    const { enrich } = await import("@/lib/early.server");
    const started = Date.now();
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(0);
    expect(state.started.map((s) => s.name)).toContain("hang/slow");
    await vi.advanceTimersByTimeAsync(ENRICH_DEADLINE_MS);
    const done = await pending;

    expect(done).toBe(3);
    expect(Date.now() - started).toBeLessThanOrEqual(ENRICH_DEADLINE_MS);
    expect(state.updated.map((u) => u.id).sort((a, b) => a - b)).toEqual([2, 3, 4]);
    expect(state.updated.some((u) => u.id === hangRepo.id)).toBe(false);
    expect(state.hangSignals.every((s) => s.aborted)).toBe(true);
    expect(state.claims).toContain("enrich:done");
    expect(console.log).toHaveBeenCalledWith("[job] enrich done: 3 of 4, skipped 1");
  });

  it("does not start a new repo when under 1 s is left before the deadline", async () => {
    state.queryDelayMs = ENRICH_DEADLINE_MS - ENRICH_MIN_REMAINING_MS + 1;
    const { enrich } = await import("@/lib/early.server");
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(state.queryDelayMs);
    expect(await pending).toBe(0);
    expect(state.started).toEqual([]);
    expect(state.updated).toEqual([]);
    expect(ghMock).not.toHaveBeenCalled();
    expect(state.claims).toContain("enrich:done");
    expect(console.log).toHaveBeenCalledWith("[job] enrich done: 0 of 4, skipped 4");
  });

  it("shrinks each repo timeout to the time left before the deadline", async () => {
    expect(enrichRepoTimeoutMs(ENRICH_DEADLINE_MS)).toBe(ENRICH_REPO_MS);
    expect(enrichRepoTimeoutMs(1500)).toBe(1500);
    expect(enrichRepoTimeoutMs(ENRICH_MIN_REMAINING_MS)).toBe(ENRICH_MIN_REMAINING_MS);
    expect(enrichCanStart(ENRICH_MIN_REMAINING_MS)).toBe(true);
    expect(enrichCanStart(ENRICH_MIN_REMAINING_MS - 1)).toBe(false);

    // The pick queries take 2 s, so every repo starts with only 2 s left on the deadline.
    state.queryDelayMs = 2000;
    const { enrich } = await import("@/lib/early.server");
    const started = Date.now();
    const pending = enrich();
    await vi.advanceTimersByTimeAsync(2000);
    const hangStart = state.started.find((s) => s.name === "hang/slow");
    expect((hangStart?.at ?? 0) - started).toBe(2000);
    await vi.advanceTimersByTimeAsync(1999);
    expect(state.hangSignals.some((s) => s.aborted)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toBe(3);
    const hangAbort = state.abortedAt.find((s) => s.name === "hang/slow");
    expect((hangAbort?.at ?? 0) - started).toBe(ENRICH_DEADLINE_MS);
    expect((hangAbort?.at ?? 0) - (hangStart?.at ?? 0)).toBe(2000);
    expect((hangAbort?.at ?? 0) - (hangStart?.at ?? 0)).toBeLessThan(ENRICH_REPO_MS);
    expect(state.claims).toContain("enrich:done");
  });
});

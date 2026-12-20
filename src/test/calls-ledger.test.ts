import { describe, expect, it } from "vitest";

import {
  buildLedger,
  callLine,
  outcomeLine,
  parseLedger,
  sha256Hex,
  stableJson,
  verifyLedger,
  type CallRecord,
} from "@/lib/calls-ledger";
import { publishLedger, type LedgerDeps, type LedgerRow } from "@/lib/calls-ledger.server";

import { latestMigrationWith } from "./sql";

const call = (id: number, over: Partial<CallRecord> = {}): CallRecord => ({
  id,
  repo_id: 1000 + id,
  full_name: `acme/repo-${id}`,
  called_at: "2026-12-21T10:00:00.123456+00:00",
  score: 74,
  confidence: 66,
  stars_at_call: 500,
  forks_at_call: 40,
  reasons: { b: 2, a: [1, { z: 1, y: 2 }] },
  stars_7d: null,
  checked_7d_at: null,
  stars_30d: null,
  checked_30d_at: null,
  ...over,
});
const at = { day: "2026-12-22", generatedAt: "2026-12-22T01:10:00.000Z", prev: null };

describe("Calls fingerprint", () => {
  it("hashes with SHA-256", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    // The fingerprint of an empty list of calls.
    expect((await buildLedger([], at)).root).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("writes a call as one fixed line, whatever order or time format the data arrives in", () => {
    expect(callLine(call(7))).toBe(
      'v1|7|1007|acme/repo-7|1797847200123|74|66|500|40|{"a":[1,{"y":2,"z":1}],"b":2}',
    );
    expect(
      callLine(
        call(7, {
          called_at: "2026-12-21T12:00:00.123+02:00",
          reasons: { a: [1, { y: 2, z: 1 }], b: 2 },
        }),
      ),
    ).toBe(callLine(call(7)));
    expect(stableJson(null)).toBe("null");
    expect(outcomeLine(call(7), 7)).toBeNull();
    expect(outcomeLine(call(7, { stars_7d: 560, checked_7d_at: "2026-12-28T10:05:00Z" }), 7)).toBe(
      "v1|7|7d|560|1798452300000",
    );
  });

  it("passes when published calls are unchanged, including results filled in later and newer calls", async () => {
    const ledger = await buildLedger([call(2), call(1)], at);
    expect(ledger.entries.map((e) => e.id)).toEqual([1, 2]);
    expect(ledger.count).toBe(2);
    const later = [
      call(1, { stars_7d: 600, checked_7d_at: "2026-12-28T10:00:00Z" }),
      call(2),
      call(3),
    ];
    expect(await verifyLedger(ledger, later)).toEqual({
      ok: true,
      fileConsistent: true,
      checked: 2,
      missing: [],
      changed: [],
      newer: 1,
    });
  });

  it("catches an edited call, an edited published result, a removed call and a doctored file", async () => {
    const done = call(1, { stars_7d: 600, checked_7d_at: "2026-12-28T10:00:00Z" });
    const ledger = await buildLedger([done, call(2), call(3)], at);
    for (const edit of [
      { stars_at_call: 400 },
      { score: 90 },
      { called_at: "2026-12-20T10:00:00.123Z" },
      { full_name: "acme/other" },
      { reasons: { a: 1 } },
      { stars_7d: 700 },
      { stars_7d: null, checked_7d_at: null },
    ] satisfies Partial<CallRecord>[]) {
      const result = await verifyLedger(ledger, [{ ...done, ...edit }, call(2), call(3)]);
      expect(result.ok).toBe(false);
      expect(result.changed).toEqual([1]);
    }
    const removed = await verifyLedger(ledger, [done, call(3)]);
    expect(removed.ok).toBe(false);
    expect(removed.missing).toEqual([2]);

    const doctored = { ...ledger, entries: ledger.entries.slice(0, 2), count: 2 };
    const check = await verifyLedger(doctored, [done, call(2), call(3)]);
    expect(check.fileConsistent).toBe(false);
    expect(check.ok).toBe(false);
  });

  it("only reads a file in the published format", async () => {
    const ledger = await buildLedger([call(1)], at);
    expect(parseLedger(JSON.parse(JSON.stringify(ledger)))).toEqual(ledger);
    expect(parseLedger({ ...ledger, v: 2 })).toBeNull();
    expect(
      parseLedger({ ...ledger, entries: [{ id: 1, call: "nope", d7: null, d30: null }] }),
    ).toBeNull();
    expect(parseLedger("x")).toBeNull();
  });
});

describe("publishing the daily fingerprint", () => {
  const setup = (
    opts: { latest?: LedgerRow | null; branch?: boolean; fileExists?: string } = {},
  ) => {
    const sent: { method: string; path: string; body?: unknown }[] = [];
    const saved: LedgerRow[] = [];
    const deps: LedgerDeps = {
      now: () => new Date("2026-12-22T01:10:00Z"),
      records: async () => [call(1), call(2)],
      latest: async () => opts.latest ?? null,
      save: async (row) => void saved.push(row),
      send: async (method, path, body) => {
        sent.push({ method, path, body });
        if (method === "GET" && path.includes("/git/ref/"))
          return { status: opts.branch === false ? 404 : 200, data: {} };
        if (method === "POST") return { status: 201, data: { sha: "abc123" } };
        if (method === "PUT")
          return opts.fileExists
            ? { status: 422, data: { message: "sha wasn't supplied" } }
            : {
                status: 201,
                data: {
                  content: { html_url: "https://github.com/x/file" },
                  commit: { sha: "c0ffee" },
                },
              };
        return {
          status: 200,
          data: { content: btoa(opts.fileExists ?? ""), html_url: "https://github.com/x/old" },
        };
      },
    };
    return { deps, sent, saved };
  };

  it("adds one file for the UTC day on the calls-ledger branch and records it", async () => {
    const { deps, sent, saved } = setup({
      latest: {
        day: "2026-12-21",
        root: "f".repeat(64),
        call_count: 1,
        prev_root: null,
        commit_sha: null,
        file_url: "u",
      },
    });
    const result = await publishLedger(deps);
    const put = sent.find((s) => s.method === "PUT");
    expect(put?.path).toBe("/repos/trippydevsolo-lgtm/omnivarus/contents/ledger/2026-12-22.json");
    const body = put?.body as { branch: string; content: string };
    expect(body.branch).toBe("calls-ledger");
    const file = parseLedger(JSON.parse(atob(body.content)));
    expect(file?.count).toBe(2);
    expect(file?.prev).toEqual({ day: "2026-12-21", root: "f".repeat(64) });
    expect(await verifyLedger(file!, [call(1), call(2)])).toMatchObject({ ok: true });
    expect(saved).toEqual([
      {
        day: "2026-12-22",
        root: file?.root,
        call_count: 2,
        prev_root: "f".repeat(64),
        commit_sha: "c0ffee",
        file_url: "https://github.com/x/file",
      },
    ]);
    expect(result).toMatchObject({ status: "published", day: "2026-12-22", calls: 2 });
  });

  it("does nothing when today's fingerprint is already recorded", async () => {
    const { deps, sent, saved } = setup({
      latest: {
        day: "2026-12-22",
        root: "a".repeat(64),
        call_count: 5,
        prev_root: null,
        commit_sha: null,
        file_url: "u",
      },
    });
    expect(await publishLedger(deps)).toMatchObject({ status: "already-published", calls: 5 });
    expect(sent).toEqual([]);
    expect(saved).toEqual([]);
  });

  it("creates the branch with its own empty history the first time", async () => {
    const { deps, sent } = setup({ branch: false });
    await publishLedger(deps);
    const posts = sent.filter((s) => s.method === "POST");
    expect(posts.map((s) => s.path.split("/git/")[1])).toEqual(["trees", "commits", "refs"]);
    expect((posts[1]?.body as { parents: string[] }).parents).toEqual([]);
    expect((posts[2]?.body as { ref: string }).ref).toBe("refs/heads/calls-ledger");
  });

  it("never overwrites a file that is already on GitHub: it records that file instead", async () => {
    const earlier = await buildLedger([call(1)], at);
    const { deps, sent, saved } = setup({ fileExists: JSON.stringify(earlier) });
    await publishLedger(deps);
    expect(sent.filter((s) => s.method === "PUT")).toHaveLength(1);
    expect(saved[0]).toMatchObject({ root: earlier.root, call_count: 1, commit_sha: null });
  });

  it("fails loudly when GitHub refuses, and records nothing", async () => {
    const { deps, saved } = setup();
    deps.send = async (method) =>
      method === "PUT" ? { status: 403, data: { message: "no" } } : { status: 200, data: {} };
    await expect(publishLedger(deps)).rejects.toThrow(/403/);
    expect(saved).toEqual([]);
  });

  it("visitors and members can read published fingerprints but never write them", () => {
    const sql = latestMigrationWith("CREATE TABLE public.calls_ledger") ?? "";
    expect(sql).toContain("GRANT SELECT ON public.calls_ledger TO anon, authenticated;");
    expect(sql).not.toMatch(
      /GRANT[^;]*(INSERT|UPDATE|DELETE)[^;]*calls_ledger TO[^;]*(anon|authenticated)/,
    );
    expect(sql).not.toMatch(/ON public\.calls_ledger FOR (INSERT|UPDATE|DELETE|ALL)/);
  });
});

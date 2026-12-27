import { beforeEach, describe, expect, it, vi } from "vitest";

import type { GuardFlag } from "@/lib/guard";
import { isHidden } from "@/lib/guard";
import { loadRepo, saveFlags } from "@/lib/radar.server";

const db = vi.hoisted(() => {
  const update = vi.fn(() => ({
    eq: vi.fn(async (): Promise<{ error: { message: string } | null }> => ({ error: null })),
  }));
  const insert = vi.fn(async () => ({ error: null }));
  const from = vi.fn((table: string) => (table === "repos" ? { update } : { insert }));
  return { from, update, insert };
});

const catalogue = vi.hoisted(() => {
  const state = { repo: null as Record<string, unknown> | null };

  function builder(table: string) {
    const q: Record<string, unknown> = {};
    const self = () => q;
    for (const method of [
      "select",
      "ilike",
      "eq",
      "neq",
      "not",
      "or",
      "order",
      "limit",
      "in",
      "lt",
    ]) {
      q[method] = vi.fn(self);
    }
    q["maybeSingle"] = vi.fn(async () => {
      if (table === "repos") return { data: state.repo, error: null };
      return { data: null, error: null };
    });
    q["then"] = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolve, reject);
    return q;
  }

  return { state, from: (table: string) => builder(table) };
});

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: db.from },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: catalogue.from }),
}));

const manual: GuardFlag = {
  id: "manual-lure",
  label: "Hidden after a manual lure review",
  detail: "Confirmed by a manual review.",
};

const activity: GuardFlag = {
  id: "activity-lure",
  label: "Brand-new account sending visitors to its own download page",
  detail: "Activity check: a fresh-account lure.",
};

function cleanDossierRepo(flag: GuardFlag) {
  const now = new Date().toISOString();
  return {
    id: 1512301627,
    full_name: "ThornMinister31/Lossless-Scaling-Desktop",
    owner: "ThornMinister31",
    name: "Lossless-Scaling-Desktop",
    avatar_url: null,
    description: "A desktop utility.",
    language: "TypeScript",
    topics: [],
    license: "MIT",
    sector: "DevTools",
    stars: 12,
    forks: 1,
    open_issues: 0,
    repo_created_at: "2020-01-01T00:00:00Z",
    pushed_at: now,
    fetched_at: now,
    v1h: 0,
    v24h: 0,
    v7d: 0,
    v1h_measured: true,
    v24h_measured: true,
    v7d_measured: true,
    gain_24h: 0,
    momentum: 0,
    stars_per_day: 0,
    early_score: null,
    early_prev: null,
    early_days: 10,
    early_conf: null,
    flagged: true,
    homepage: "https://example.com",
    archived: false,
    details: {
      v: 4,
      licenseCheckedAt: now,
      readme: "A desktop utility.",
      languages: [],
      commits: { sampled: 40, in7d: 2, capped7d: false, authors: [] },
      root: [{ path: "README.md", type: "file" }],
      workflows: 0,
      dependabot: false,
      securityPolicy: false,
      owner: { type: "User", since: "2018-01-01T00:00:00Z" },
      readmeHits: [],
    },
    details_fetched_at: now,
    early_parts: null,
    ext: null,
    found_by: null,
    flag_reasons: [flag],
  };
}

describe("manual lure flags", () => {
  beforeEach(() => {
    db.from.mockClear();
    db.update.mockClear();
    db.insert.mockClear();
    db.update.mockImplementation(() => ({
      eq: vi.fn(async (): Promise<{ error: { message: string } | null }> => ({ error: null })),
    }));
    catalogue.state.repo = null;
    process.env["SUPABASE_URL"] = "http://localhost";
    process.env["SUPABASE_PUBLISHABLE_KEY"] = "test-publishable-key";
  });

  it("keeps a manually hidden repo flagged when the dossier recheck finds nothing", async () => {
    const merged = await saveFlags(1512301627, [manual], [], {
      fullName: "ThornMinister31/Lossless-Scaling-Desktop",
      source: "Dossier check (README, files, activity)",
    });

    expect(merged).toEqual([manual]);
    expect(isHidden(merged)).toBe(true);
    // No write: the stored flagged=true and manual-lure reason remain untouched.
    expect(db.from).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("returns a stored activity-lure flag when a later check finds nothing", async () => {
    const merged = await saveFlags(42, [activity], [], {
      fullName: "fresh/lure-repo",
      source: "Dossier check (README, files, activity)",
    });

    expect(merged).toEqual([activity]);
    expect(isHidden(merged)).toBe(true);
    expect(db.from).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("still returns the merged lure flags when saving a changed list fails", async () => {
    db.update.mockImplementation(() => ({
      eq: vi.fn(async () => ({ error: { message: "write failed" } })),
    }));
    const extra: GuardFlag = {
      id: "text-crack",
      label: "Offers cracked or pirated software",
      detail: "Wording check.",
    };

    const merged = await saveFlags(1512301627, [manual], [extra], {
      fullName: "ThornMinister31/Lossless-Scaling-Desktop",
      source: "Dossier check (README, files, activity)",
    });

    expect(merged).toEqual([extra, manual]);
    expect(isHidden(merged)).toBe(true);
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("returns merged flags after a successful write", async () => {
    const extra: GuardFlag = {
      id: "text-crack",
      label: "Offers cracked or pirated software",
      detail: "Wording check.",
    };

    const merged = await saveFlags(1512301627, [manual], [extra], {
      fullName: "ThornMinister31/Lossless-Scaling-Desktop",
      source: "Dossier check (README, files, activity)",
    });

    expect(merged).toEqual([extra, manual]);
    expect(db.update).toHaveBeenCalled();
    expect(db.insert).toHaveBeenCalled();
  });

  it("keeps a manual-lure dossier flagged so the warning banner can render", async () => {
    catalogue.state.repo = cleanDossierRepo(manual);

    const repo = await loadRepo("ThornMinister31", "Lossless-Scaling-Desktop");

    expect(repo).not.toBeNull();
    expect(repo?.flagged).toBe(true);
    expect(repo?.flag_reasons).toEqual([manual]);
    expect(isHidden(repo?.flag_reasons ?? [])).toBe(true);
    expect(db.update).not.toHaveBeenCalled();
  });

  it("keeps an activity-lure dossier flagged so the warning banner can render", async () => {
    catalogue.state.repo = cleanDossierRepo(activity);

    const repo = await loadRepo("ThornMinister31", "Lossless-Scaling-Desktop");

    expect(repo).not.toBeNull();
    expect(repo?.flagged).toBe(true);
    expect(repo?.flag_reasons).toEqual([activity]);
    expect(isHidden(repo?.flag_reasons ?? [])).toBe(true);
    expect(db.update).not.toHaveBeenCalled();
  });
});

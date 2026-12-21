import { describe, expect, it } from "vitest";

import {
  EXPORT_FORMAT,
  MAX_ROWS,
  MEMBER_TABLES,
  allowDownload,
  buildExport,
  exportFileName,
} from "@/lib/my-data";
import { readFileSync } from "node:fs";

const account = {
  id: "u1",
  email: "a@example.com",
  created_at: "2026-12-01T00:00:00Z",
  last_sign_in_at: null,
  sign_in_methods: [{ provider: "google", linked_at: "2026-12-01T00:00:00Z" }],
};

describe("Download my data", () => {
  it("has every member table, empty when there are no rows", () => {
    const f = buildExport(account, { watchlist_items: [{ full_name: "a/b" }] }, new Date(0));
    expect(f.format).toBe(EXPORT_FORMAT);
    expect(Object.keys(f.data)).toEqual([...MEMBER_TABLES]);
    expect(f.data.watchlist_items).toHaveLength(1);
    expect(f.data.messages).toEqual([]);
    expect(f.truncated).toEqual([]);
  });

  it("caps a table and says so instead of hiding it", () => {
    const many = Array.from({ length: MAX_ROWS + 1 }, (_, i) => ({ i }));
    const f = buildExport(account, { repo_votes: many }, new Date(0));
    expect(f.data.repo_votes).toHaveLength(MAX_ROWS);
    expect(f.truncated).toEqual(["repo_votes"]);
  });

  it("names the file by UTC day", () => {
    expect(exportFileName(new Date("2026-12-21T23:30:00Z"))).toBe(
      "omnivarus-my-data-2026-12-21.json",
    );
  });

  it("allows three downloads per ten minutes per account", () => {
    const log = new Map<string, number[]>();
    expect([0, 1, 2, 3].map((t) => allowDownload(log, "u1", t))).toEqual([true, true, true, false]);
    expect(allowDownload(log, "u2", 3)).toBe(true);
    expect(allowDownload(log, "u1", 10 * 60_000 + 1)).toBe(true);
  });

  it("covers every table with a user_id column", () => {
    const types = readFileSync("src/integrations/supabase/types.ts", "utf8");
    const tables = types.split("Tables: {")[1]!.split("Views: {")[0]!;
    const withUser = [...tables.matchAll(/\n {6}(\w+): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/g)]
      .filter((m) => /\n {10}user_id\??:/.test(m[2]!))
      .map((m) => m[1]);
    expect([...withUser].sort()).toEqual([...MEMBER_TABLES].sort());
  });

  it("reads rows for the verified session user only", () => {
    const fn = readFileSync("src/lib/my-data.functions.ts", "utf8");
    expect(fn).toContain("requireSupabaseAuth");
    expect(fn).toContain("readMyData(context.userId)");
    expect(fn).not.toContain("inputValidator");
  });
});

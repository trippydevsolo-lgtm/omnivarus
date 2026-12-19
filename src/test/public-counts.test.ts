import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { latestFunction, latestMigrationWith } from "./sql";

const fn = latestFunction("repo_public_counts") ?? "";

describe("public watch and signal counts", () => {
  it("returns totals only, one row per repo, for the five signal kinds", () => {
    const returns = /returns table\(([^)]*)\)/i.exec(fn)?.[1] ?? "";
    expect(returns.split(",").map((c) => c.trim().split(" ")[0])).toEqual([
      "full_name",
      "watchers",
      "boost",
      "prod",
      "side",
      "docs",
      "friction",
    ]);
    // user_id is only ever counted, never selected into the result.
    expect(fn.match(/user_id/g)).toEqual(["user_id"]);
    expect(fn).toContain("count(distinct i.user_id)");
  });

  it("counts signals over 7 days and caps one call at 100 repos", () => {
    expect(fn).toContain("::date - 7");
    expect(fn).toContain("names[1:100]");
  });

  it("is read-only, security definer, and open to signed-out visitors", () => {
    expect(fn).toMatch(/stable security definer set search_path = public/i);
    expect(fn).not.toMatch(/\b(insert|update|delete)\b/i);
    const migration = latestMigrationWith("function public.repo_public_counts") ?? "";
    expect(migration).toContain(
      "grant execute on function public.repo_public_counts(text[]) to anon, authenticated",
    );
  });

  it("never feeds Early Signal, Calls or Breakout", () => {
    const sources = ["early.ts", "early.server.ts", "signals.ts"].map((f) =>
      readFileSync(join(process.cwd(), "src/lib", f), "utf8"),
    );
    for (const name of ["early_inputs", "store_early", "signal_counts", "ingest_repos"]) {
      sources.push(latestFunction(name) ?? "");
    }
    for (const s of sources) {
      expect(s).not.toMatch(/repo_public_counts|watchlist_items|repo_votes/);
    }
  });
});

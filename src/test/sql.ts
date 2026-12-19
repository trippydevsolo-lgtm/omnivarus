import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "drizzle/migrations");

/** The newest `create function public.<name>(...)` statement in the migrations, or null. */
export function latestFunction(name: string): string | null {
  const re = new RegExp(`create\\s+(or\\s+replace\\s+)?function\\s+public\\.${name}\\s*\\(`, "gi");
  const files = readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse();
  for (const f of files) {
    const sql = readFileSync(join(DIR, f), "utf8");
    let start = -1;
    for (const m of sql.matchAll(re)) start = m.index;
    if (start < 0) continue;
    const rest = sql.slice(start);
    const end = /\$\w*\$\s*;/.exec(rest);
    return end ? rest.slice(0, end.index + end[0].length) : rest;
  }
  return null;
}

/** Everything in the newest migration that mentions the text. */
export function latestMigrationWith(text: string): string | null {
  const files = readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .reverse();
  for (const f of files) {
    const sql = readFileSync(join(DIR, f), "utf8");
    if (sql.includes(text)) return sql;
  }
  return null;
}

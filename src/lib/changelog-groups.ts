// Changelog entries grouped by calendar month, newest month first. Pure, so it is tested.
import type { ChangeEntry } from "./changelog";

export type MonthGroup = { key: string; label: string; entries: ChangeEntry[] };

/** Entries shown in a month before "Show more". */
export const MONTH_PREVIEW = 8;

export function byMonth(entries: ChangeEntry[]): MonthGroup[] {
  const groups = new Map<string, ChangeEntry[]>();
  for (const e of entries) {
    const key = e.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, list]) => ({
      key,
      label: new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
      // Newest first inside a month too; entries of one day keep their written order.
      entries: list
        .map((e, i) => ({ e, i }))
        .sort((x, y) => y.e.date.localeCompare(x.e.date) || x.i - y.i)
        .map((x) => x.e),
    }));
}

// "New" badges: each new page or sector carries the UTC day it went live (its changelog date), and
// the badge disappears by itself NEW_FOR_DAYS later. No database, no tracking of who has seen what.
// Add a line here in the same change that ships a page; old lines can stay, they simply expire.

export const NEW_FOR_DAYS = 14;

/** Page path → the UTC day it went live. */
export const NEW_PAGES: Record<string, string> = {
  "/status": "2026-12-22",
  "/movers": "2026-12-23",
  "/badge": "2026-12-23",
  "/graph": "2026-12-24",
  "/calls/called": "2026-12-24",
  "/sectors": "2026-12-24",
  "/calls/results": "2026-12-28",
  "/calls/evidence": "2027-01-01",
  "/about": "2027-01-01",
  "/developers": "2027-01-01",
  "/support": "2027-01-01",
  "/pricing": "2027-01-01",
  "/partners": "2027-01-01",
};

/** Sector name → the UTC day it was added. */
export const NEW_SECTORS: Record<string, string> = {
  "Coding Agents": "2026-12-24",
  Observability: "2026-12-24",
  "Formal Methods": "2026-12-28",
  "Desktop Apps": "2026-12-28",
  "Networking & VPN": "2026-12-29",
};

/** True from the go-live day until NEW_FOR_DAYS whole days after it (UTC). */
export function isNewSince(since: string | undefined, now: number): boolean {
  if (!since) return false;
  const start = Date.parse(`${since}T00:00:00Z`);
  if (Number.isNaN(start)) return false;
  return now >= start && now < start + NEW_FOR_DAYS * 86_400_000;
}

export const isNewPage = (path: string, now: number) => isNewSince(NEW_PAGES[path], now);
export const isNewSector = (name: string | null | undefined, now: number) =>
  !!name && isNewSince(NEW_SECTORS[name], now);

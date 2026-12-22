// "Download my data": everything Omnivarus stores for one signed-in account, in one JSON file.
// Pure: the rows in, the file out. The server reads the rows for the caller's own account only.

/** Tables that hold rows tied to a member, and the column that ties them. Keep in sync with the schema. */
export const MEMBER_TABLES = [
  "watchlist_items",
  "followed_builders",
  "repo_votes",
  "roadmap_votes",
  "messages",
  "feature_requests",
  "request_log",
  "repo_reports",
  "user_roles",
  "member_names",
] as const;
export type MemberTable = (typeof MEMBER_TABLES)[number];

/** Per table, at most this many rows go in the file (far above what one member can create). */
export const MAX_ROWS = 5000;
export const EXPORT_FORMAT = "omnivarus-my-data";

export type AccountPart = {
  id: string;
  email: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  sign_in_methods: { provider: string; linked_at: string | null }[];
};

export type MyData = {
  format: typeof EXPORT_FORMAT;
  version: 1;
  exported_at: string;
  note: string;
  account: AccountPart;
  data: Record<MemberTable, unknown[]>;
  truncated: MemberTable[];
};

export const EXPORT_NOTE =
  "Everything Omnivarus stores for your account. Things kept only in your browser (a watchlist made before signing in, recently viewed repos, settings) are not on our servers and are not in this file. Public repo data is not personal and is left out.";

export function buildExport(
  account: AccountPart,
  rows: Partial<Record<MemberTable, unknown[] | null>>,
  now: Date,
): MyData {
  const data = {} as Record<MemberTable, unknown[]>;
  const truncated: MemberTable[] = [];
  for (const t of MEMBER_TABLES) {
    const r = rows[t] ?? [];
    if (r.length > MAX_ROWS) truncated.push(t);
    data[t] = r.slice(0, MAX_ROWS);
  }
  return {
    format: EXPORT_FORMAT,
    version: 1,
    exported_at: now.toISOString(),
    note: EXPORT_NOTE,
    account,
    data,
    truncated,
  };
}

export const exportFileName = (now: Date) =>
  `omnivarus-my-data-${now.toISOString().slice(0, 10)}.json`;

/** At most `max` downloads per account in `windowMs`. `log` maps user id to send times, updated in place. */
export function allowDownload(
  log: Map<string, number[]>,
  userId: string,
  now: number,
  max = 3,
  windowMs = 10 * 60_000,
): boolean {
  const recent = (log.get(userId) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    log.set(userId, recent);
    return false;
  }
  recent.push(now);
  log.set(userId, recent);
  if (log.size > 5000) log.clear();
  return true;
}

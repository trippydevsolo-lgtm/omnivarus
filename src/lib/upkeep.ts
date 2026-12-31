// Answers a developer asks before adopting a repo: does it ship releases, how fast do pull
// requests and issues get handled, how to contribute, and does it hang on one person.
// Pure: the server reads GitHub (src/lib/upkeep.server.ts) and passes the lists in. Facts only:
// nothing here changes any Omnivarus score, label, flag or Call.
import { msg } from "@/i18n";

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Fewer items than this give no median: one or two are an anecdote, not a pace. */
export const MIN_SAMPLE = 5;

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export type GhRelease = {
  tag_name: string;
  name?: string | null;
  published_at: string | null;
  draft?: boolean;
  prerelease?: boolean;
  html_url?: string;
};

export type ReleaseFacts = {
  /** Releases in the sample (the latest 20 at most), drafts left out. */
  sampled: number;
  latest: { tag: string; at: string; url: string | null } | null;
  /** The newest pre-release when it is newer than the latest full release. */
  preview: { tag: string; at: string } | null;
  /** Full releases in the last 365 days, within the sample. */
  lastYear: number;
  /** Median days between the sampled full releases; null with fewer than three. */
  gapDays: number | null;
  /** True for a 0.x version, false for 1.0 and up, null when the tag isn't a version number. */
  preOne: boolean | null;
};

export function majorOf(tag: string): number | null {
  const m = /(?:^|[^\d.])v?(\d+)\.\d+(?:\.\d+)*(?:[-+][\w.-]*)?$/i.exec(tag.trim());
  return m ? Number(m[1]) : null;
}

export function releaseFacts(list: GhRelease[], now: number): ReleaseFacts {
  const dated = list
    .filter((r) => !r.draft && r.published_at)
    .sort((a, b) => Date.parse(b.published_at!) - Date.parse(a.published_at!));
  const full = dated.filter((r) => !r.prerelease);
  const top = full[0] ?? null;
  const pre = dated.find((r) => r.prerelease) ?? null;
  const times = full.map((r) => Date.parse(r.published_at!));
  const gaps = times.slice(1).map((t, i) => (times[i]! - t) / DAY);
  const major = top ? majorOf(top.tag_name) : null;
  return {
    sampled: dated.length,
    latest: top ? { tag: top.tag_name, at: top.published_at!, url: top.html_url ?? null } : null,
    preview:
      pre && (!top || Date.parse(pre.published_at!) > Date.parse(top.published_at!))
        ? { tag: pre.tag_name, at: pre.published_at! }
        : null,
    lastYear: times.filter((t) => now - t <= 365 * DAY).length,
    gapDays: full.length >= 3 ? median(gaps) : null,
    preOne: major === null ? null : major === 0,
  };
}

export type GhPull = {
  created_at: string;
  merged_at: string | null;
  closed_at: string | null;
  author_association?: string;
  user?: { type?: string; login?: string } | null;
};

const TEAM = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
const isBot = (u: GhPull["user"]) =>
  u?.type === "Bot" || /\[bot\]$|-bot$|^dependabot|^renovate/i.test(u?.login ?? "");

export type PullFacts = {
  sampled: number;
  merged: number;
  /** Closed without being merged. */
  closedUnmerged: number;
  /** Median hours from opening to merge, merged pull requests only. */
  mergeHours: number | null;
  /** Merged pull requests from people outside the team (bots left out), as a share of 100. */
  outsidePct: number | null;
  outsideMerged: number;
  /** Merged pull requests by bots, such as dependency updates. */
  botMerged: number;
};

export function pullFacts(list: GhPull[]): PullFacts {
  const merged = list.filter((p) => p.merged_at);
  const people = merged.filter((p) => !isBot(p.user));
  const outside = people.filter((p) => !TEAM.has(p.author_association ?? ""));
  return {
    sampled: list.length,
    merged: merged.length,
    closedUnmerged: list.length - merged.length,
    mergeHours:
      merged.length < MIN_SAMPLE
        ? null
        : median(merged.map((p) => (Date.parse(p.merged_at!) - Date.parse(p.created_at)) / HOUR)),
    outsidePct:
      people.length >= MIN_SAMPLE ? Math.round((outside.length / people.length) * 100) : null,
    outsideMerged: outside.length,
    botMerged: merged.length - people.length,
  };
}

export type GhIssue = {
  created_at: string;
  closed_at: string | null;
  pull_request?: unknown;
  state_reason?: string | null;
};

export type IssueFacts = {
  sampled: number;
  /** Median hours from opening to closing, issues closed as done or not planned alike. */
  closeHours: number | null;
  /** Closed as not planned (won't fix, duplicate, stale), as a share of 100. */
  notPlannedPct: number | null;
};

/** The latest closed issues; pull requests, which GitHub's issue list includes, are left out. */
export function issueFacts(list: GhIssue[], max = 30): IssueFacts {
  const issues = list.filter((i) => !i.pull_request && i.closed_at).slice(0, max);
  const notPlanned = issues.filter((i) => i.state_reason === "not_planned").length;
  return {
    sampled: issues.length,
    closeHours:
      issues.length < MIN_SAMPLE
        ? null
        : median(issues.map((i) => (Date.parse(i.closed_at!) - Date.parse(i.created_at)) / HOUR)),
    notPlannedPct:
      issues.length >= MIN_SAMPLE ? Math.round((notPlanned / issues.length) * 100) : null,
  };
}

/** "3 h", "2 days", "5 weeks": a duration in the largest unit that reads naturally. */
export function spanParts(hours: number): { n: number; unit: "h" | "d" | "w" | "mo" } {
  if (hours < 48) return { n: Math.max(1, Math.round(hours)), unit: "h" };
  const days = hours / 24;
  if (days < 21) return { n: Math.round(days), unit: "d" };
  if (days < 90) return { n: Math.round(days / 7), unit: "w" };
  return { n: Math.round(days / 30), unit: "mo" };
}

export type ContribPath = { id: string; label: string; path: string };

const CONTRIB: { id: string; label: string; re: RegExp }[] = [
  {
    id: "contributing",
    label: msg("Contributing guide"),
    re: /^(\.github\/|docs\/)?contributing(\.\w+)?$/i,
  },
  {
    id: "issue-templates",
    label: msg("Issue templates"),
    re: /^\.github\/ISSUE_TEMPLATE(\/|\.md$)/i,
  },
  {
    id: "pr-template",
    label: msg("Pull request template"),
    re: /^(\.github\/|docs\/)?pull_request_template(\.md)?$|^\.github\/PULL_REQUEST_TEMPLATE\//i,
  },
  {
    id: "conduct",
    label: msg("Code of conduct"),
    re: /^(\.github\/|docs\/)?code_of_conduct(\.\w+)?$/i,
  },
  { id: "owners", label: msg("Code owners"), re: /^(\.github\/|docs\/)?CODEOWNERS$/i },
  {
    id: "governance",
    label: msg("Governance"),
    re: /^(\.github\/|docs\/)?(governance|maintainers)(\.\w+)?$/i,
  },
  { id: "support", label: msg("Support page"), re: /^(\.github\/|docs\/)?support(\.\w+)?$/i },
  { id: "funding", label: msg("Funding links"), re: /^\.github\/funding\.ya?ml$/i },
];

/** Files that say how to report, contribute and support, found anywhere GitHub reads them. */
export function contribPaths(paths: string[]): ContribPath[] {
  const out: ContribPath[] = [];
  for (const c of CONTRIB) {
    const hit = paths.find((p) => c.re.test(p));
    if (!hit) continue;
    const dir = /^\.github\/(ISSUE_TEMPLATE|PULL_REQUEST_TEMPLATE)\//i.exec(hit);
    out.push({ id: c.id, label: c.label, path: dir ? `.github/${dir[1]}` : hit });
  }
  return out;
}

/** True when one person made most of the sampled commits: the project leans on them. */
export function leansOnOne(authors: { login: string; count: number }[], sampled: number) {
  // Bots such as dependency updaters are not people a project leans on.
  const top = authors.find((a) => !/\[bot\]$|^dependabot|^renovate|^github-actions/i.test(a.login));
  if (!top || sampled < 10) return null;
  const share = Math.round((top.count / sampled) * 100);
  return share >= 75 ? { login: top.login, share } : null;
}

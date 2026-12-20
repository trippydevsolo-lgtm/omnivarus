// "Since your last visit" for the watchlist. Works entirely in the browser: a snapshot of each
// watched repo is kept in localStorage and compared with today's numbers. Nothing is sent anywhere.
import { earlyView } from "@/lib/early";
import { classifySignal, type SignalLabel } from "@/lib/signals";

export const SNAPSHOT_KEY = "firstblip:watchlist-seen";
export const SNAPSHOT_VERSION = 1;

export type ChangeLabel = SignalLabel | "FLAGGED";

export type SnapshotEntry = {
  stars: number;
  momentum: number;
  label: ChangeLabel;
  /** Early Signal score, or null while the repo is still warming up. */
  early: number | null;
};

export type Snapshot = {
  v: typeof SNAPSHOT_VERSION;
  /** ISO time the snapshot was taken. */
  at: string;
  repos: Record<string, SnapshotEntry>;
};

type DiffInput = {
  full_name: string;
  stars: number;
  momentum: number;
  v1h: number;
  v1h_measured: boolean;
  v24h: number;
  v24h_measured: boolean;
  v7d: number;
  v7d_measured: boolean;
  early_score: number | null;
  early_prev: number | null;
  early_days: number;
  early_conf: number | null;
  flagged?: boolean;
};

export type RepoChange = {
  full_name: string;
  /** Repo was not tracked (or not watched) when the snapshot was taken. */
  isNew: boolean;
  starsDelta: number;
  momentumDelta: number;
  labelFrom: ChangeLabel | null;
  labelTo: ChangeLabel;
  earlyFrom: number | null;
  earlyTo: number | null;
};

/** Momentum moves smaller than this are noise and are not reported. */
export const MOMENTUM_NOISE = 1;
/** Early Signal moves smaller than this are not reported (matches the rising/falling arrows). */
export const EARLY_NOISE = 5;

const keyOf = (name: string) => name.toLowerCase();

export function entryFor(repo: DiffInput): SnapshotEntry {
  const view = earlyView(repo);
  return {
    stars: repo.stars,
    momentum: Math.round(repo.momentum * 10) / 10,
    label: repo.flagged ? "FLAGGED" : classifySignal(repo),
    early: view.state === "ready" ? view.score : null,
  };
}

export function takeSnapshot(repos: DiffInput[], now = new Date()): Snapshot {
  const out: Record<string, SnapshotEntry> = {};
  for (const r of repos) out[keyOf(r.full_name)] = entryFor(r);
  return { v: SNAPSHOT_VERSION, at: now.toISOString(), repos: out };
}

/** Reads a stored snapshot; anything malformed counts as no snapshot. */
export function parseSnapshot(raw: string | null): Snapshot | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<Snapshot>;
    if (s?.v !== SNAPSHOT_VERSION || typeof s.at !== "string" || !s.repos) return null;
    if (Number.isNaN(Date.parse(s.at)) || typeof s.repos !== "object") return null;
    return s as Snapshot;
  } catch {
    return null;
  }
}

/** Changes between the snapshot and now, biggest movers first. Unchanged repos are left out. */
export function diffSnapshot(prev: Snapshot, repos: DiffInput[]): RepoChange[] {
  const changes: RepoChange[] = [];
  for (const repo of repos) {
    const now = entryFor(repo);
    const before = prev.repos[keyOf(repo.full_name)];
    if (!before) {
      changes.push({
        full_name: repo.full_name,
        isNew: true,
        starsDelta: 0,
        momentumDelta: 0,
        labelFrom: null,
        labelTo: now.label,
        earlyFrom: null,
        earlyTo: now.early,
      });
      continue;
    }
    const starsDelta = now.stars - before.stars;
    const momentumDelta = Math.round((now.momentum - before.momentum) * 10) / 10;
    const earlyMoved =
      (before.early === null) !== (now.early === null) ||
      (before.early !== null &&
        now.early !== null &&
        Math.abs(now.early - before.early) >= EARLY_NOISE);
    const moved =
      starsDelta !== 0 ||
      Math.abs(momentumDelta) >= MOMENTUM_NOISE ||
      before.label !== now.label ||
      earlyMoved;
    if (!moved) continue;
    changes.push({
      full_name: repo.full_name,
      isNew: false,
      starsDelta,
      momentumDelta,
      labelFrom: before.label,
      labelTo: now.label,
      earlyFrom: before.early,
      earlyTo: now.early,
    });
  }
  const weight = (c: RepoChange) =>
    (c.labelFrom !== c.labelTo ? 1000 : 0) +
    Math.abs(c.momentumDelta) * 10 +
    Math.abs(c.starsDelta);
  return changes.sort((a, b) => weight(b) - weight(a));
}

/** Fired on this window when the snapshot is saved, so the header alert dot can update. */
export const SNAPSHOT_EVENT = "firstblip:watchlist-seen";

/**
 * Watchlist alerts: the changes worth a dot in the header. Only signal label changes count
 * (reached Breakout, malware-flagged, cooled down...), never plain star or momentum moves,
 * and never a repo that is simply new on the list. Breakout and Flagged come first.
 */
export function alertsOf(changes: RepoChange[]): RepoChange[] {
  const rank = (c: RepoChange) => (c.labelTo === "FLAGGED" ? 0 : c.labelTo === "BREAKOUT" ? 1 : 2);
  return changes
    .filter((c) => !c.isNew && c.labelFrom !== null && c.labelFrom !== c.labelTo)
    .sort((a, b) => rank(a) - rank(b));
}

export const isAlert = (c: RepoChange) =>
  !c.isNew && c.labelFrom !== null && c.labelFrom !== c.labelTo;

export function readSnapshot(): Snapshot | null {
  try {
    return parseSnapshot(window.localStorage.getItem(SNAPSHOT_KEY));
  } catch {
    return null;
  }
}

export function writeSnapshot(s: Snapshot) {
  try {
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(s));
    window.dispatchEvent(new Event(SNAPSHOT_EVENT));
  } catch {
    // Storage full or blocked: the panel simply starts fresh next time.
  }
}

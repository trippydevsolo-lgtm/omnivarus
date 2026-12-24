// Star check: a small, honest look at who starred a repo lately. Pure and tested.
// Counts only. Never names an account, never feeds a score, label, Call or flag.
import { msg } from "@/i18n/messages";

/** Accounts younger than this when they starred count as new. */
export const NEW_ACCOUNT_DAYS = 30;
/** At most this many recent stargazers are looked at. */
export const STAR_SAMPLE = 100;
/** Fewer than this and the panel says the sample is too small to read anything into. */
export const MIN_SAMPLE = 10;

export type Stargazer = {
  /** When the star was given (from the repo's public activity feed). */
  starredAt: string;
  /** Null when GitHub no longer has the account (deleted or suspended). */
  user: {
    createdAt: string;
    followers: number;
    following: number;
    publicRepos: number;
  } | null;
};

export type StarCheck = {
  sampled: number;
  /** Account under NEW_ACCOUNT_DAYS old on the day it starred. */
  newAccounts: number;
  /** No public repos, no followers and following nobody. */
  emptyAccounts: number;
  /** Either of the two above, each account counted once. */
  either: number;
  /** Accounts GitHub no longer has. */
  gone: number;
  /** Oldest and newest star in the sample. */
  from: string | null;
  to: string | null;
};

const DAY = 86_400_000;

export function isNewAccount(s: Stargazer): boolean {
  if (!s.user) return false;
  const age = Date.parse(s.starredAt) - Date.parse(s.user.createdAt);
  return Number.isFinite(age) && age < NEW_ACCOUNT_DAYS * DAY;
}

export function isEmptyAccount(s: Stargazer): boolean {
  return (
    s.user !== null && s.user.publicRepos === 0 && s.user.followers === 0 && s.user.following === 0
  );
}

export function summarizeStars(list: Stargazer[]): StarCheck {
  const sample = list.slice(0, STAR_SAMPLE);
  let newAccounts = 0;
  let emptyAccounts = 0;
  let either = 0;
  let gone = 0;
  const times: number[] = [];
  for (const s of sample) {
    const t = Date.parse(s.starredAt);
    if (Number.isFinite(t)) times.push(t);
    if (!s.user) {
      gone += 1;
      continue;
    }
    const n = isNewAccount(s);
    const e = isEmptyAccount(s);
    if (n) newAccounts += 1;
    if (e) emptyAccounts += 1;
    if (n || e) either += 1;
  }
  return {
    sampled: sample.length,
    newAccounts,
    emptyAccounts,
    either,
    gone,
    from: times.length ? new Date(Math.min(...times)).toISOString() : null,
    to: times.length ? new Date(Math.max(...times)).toISOString() : null,
  };
}

/** Share of the sample, rounded, or null when the sample is too small to mean anything. */
export function share(part: number, check: StarCheck): number | null {
  if (check.sampled < MIN_SAMPLE) return null;
  return Math.round((part / check.sampled) * 100);
}

/** The one plain sentence the panel always shows beside the counts. */
export const NOT_PROOF = msg(
  "Not proof of fake stars. Plenty of real people make an account to star one project and never post code. A high share is a reason to look closer, not a verdict, and it never changes any Omnivarus score, label or Call.",
);

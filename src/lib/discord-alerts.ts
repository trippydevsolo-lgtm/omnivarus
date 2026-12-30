// Discord channel alerts: what gets posted and how it reads. Pure functions, no network.
import { HIT_30D, HIT_7D, callOutcome } from "@/lib/early";
import { SITE_ORIGIN } from "@/lib/feeds";

/** At most this many posts per run; anything beyond goes into one "and N more" line. */
export const MAX_POSTS_PER_RUN = 5;
/** A repo that stays in Breakout is posted again only after this long out of the list. */
export const BREAKOUT_REPOST_DAYS = 7;

export type AlertCall = {
  id: number;
  full_name: string;
  called_at: string;
  score: number;
  confidence: number;
  stars_at_call: number;
  stars_7d: number | null;
  checked_7d_at: string | null;
  stars_30d: number | null;
  checked_30d_at: string | null;
};

export type AlertBreakout = {
  full_name: string;
  stars: number;
  v24h: number;
  v24h_measured: boolean;
};

export type AlertState = {
  /** Newest Call or grade time already handled. */
  cursor: string;
  /** Repos posted as Breakout, with when they were last seen in Breakout. */
  breakouts: Record<string, string>;
};

export type AlertEvent =
  | { kind: "call"; call: AlertCall }
  | { kind: "grade7" | "grade30"; call: AlertCall }
  | { kind: "breakout"; repo: AlertBreakout };

/** Only real Discord channel webhooks; anything else is ignored. */
export function validWebhook(url: string | undefined | null): url is string {
  if (!url) return false;
  return /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(
    url.trim(),
  );
}

const later = (a: string | null, b: string) => a !== null && Date.parse(a) > Date.parse(b);

/** Calls made or graded after the cursor, oldest first, and the new cursor. */
export function callEvents(
  calls: AlertCall[],
  cursor: string,
): { events: AlertEvent[]; cursor: string } {
  const out: { at: string; e: AlertEvent }[] = [];
  let next = cursor;
  const bump = (t: string) => {
    if (Date.parse(t) > Date.parse(next)) next = t;
  };
  for (const c of calls) {
    if (later(c.called_at, cursor)) {
      out.push({ at: c.called_at, e: { kind: "call", call: c } });
      bump(c.called_at);
    }
    if (c.checked_7d_at !== null && later(c.checked_7d_at, cursor)) {
      out.push({ at: c.checked_7d_at!, e: { kind: "grade7", call: c } });
      bump(c.checked_7d_at!);
    }
    if (c.checked_30d_at !== null && later(c.checked_30d_at, cursor)) {
      out.push({ at: c.checked_30d_at!, e: { kind: "grade30", call: c } });
      bump(c.checked_30d_at!);
    }
  }
  out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return { events: out.map((o) => o.e), cursor: next };
}

/**
 * Breakouts not posted in the last BREAKOUT_REPOST_DAYS. Repos still in Breakout keep their
 * "last seen" fresh, so a repo that stays up is posted once; one that drops out for a week can return.
 */
export function breakoutEvents(
  current: AlertBreakout[],
  seen: Record<string, string>,
  now: number,
): { events: AlertEvent[]; breakouts: Record<string, string> } {
  const keep = now - BREAKOUT_REPOST_DAYS * 86_400_000;
  const next: Record<string, string> = {};
  for (const [name, at] of Object.entries(seen)) if (Date.parse(at) >= keep) next[name] = at;
  const events: AlertEvent[] = [];
  const stamp = new Date(now).toISOString();
  for (const r of current) {
    if (!(r.full_name in next)) events.push({ kind: "breakout", repo: r });
    next[r.full_name] = stamp;
  }
  return { events, breakouts: next };
}

const pct = (later: number, at: number) => (at > 0 ? ((later - at) / at) * 100 : 0);
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`;
const repoUrl = (fullName: string) => `${SITE_ORIGIN}/repo/${fullName}`;
// Repo names are plain text in Discord: escape markdown so a name can't style or hide the post.
const esc = (s: string) => s.replace(/([\\*_`~|>[\]()#-])/g, "\\$1");

/** One Discord message per event. Plain text, no mentions. */
export function eventText(e: AlertEvent): string {
  if (e.kind === "breakout") {
    const g = e.repo.v24h_measured ? ` · ${signed(e.repo.v24h)} stars in 24h (measured)` : "";
    return `🚀 **Breakout:** ${esc(e.repo.full_name)} · ${e.repo.stars.toLocaleString("en")} stars${g}\n${repoUrl(e.repo.full_name)}`;
  }
  const c = e.call;
  if (e.kind === "call")
    return `📡 **New Call:** ${esc(c.full_name)} · Early Signal ${c.score}, confidence ${c.confidence}% · ${c.stars_at_call.toLocaleString("en")} stars at the call. Graded at 7 and 30 days.\n${repoUrl(c.full_name)}`;
  const seven = e.kind === "grade7";
  const need = seven ? "10%" : "25%";
  const reading = seven ? c.stars_7d : c.stars_30d;
  if (reading === null)
    return `❌ Miss at ${seven ? 7 : 30} days: ${esc(c.full_name)} · GitHub no longer serves this repo, so the Call counts as a miss\n<${SITE_ORIGIN}/calls>`;
  const later = reading;
  const result = callOutcome(c.stars_at_call, later, seven ? HIT_7D : HIT_30D);
  return `${result === "hit" ? "✅ Hit" : "❌ Miss"} at ${seven ? 7 : 30} days: ${esc(c.full_name)} · ${signed(pct(later, c.stars_at_call))} stars since the call (a hit needs ${need})\n<${SITE_ORIGIN}/calls>`;
}

/** Which channel an event goes to: Calls and their grades, or Breakouts. */
export type AlertChannel = "calls" | "breakouts";
export const channelOf = (e: AlertEvent): AlertChannel =>
  e.kind === "breakout" ? "breakouts" : "calls";

const SEE_ALL: Record<AlertChannel | "all", string> = {
  calls: `See every Call at <${SITE_ORIGIN}/calls>.`,
  breakouts: `See every Breakout at <${SITE_ORIGIN}/screener>.`,
  all: `See everything at <${SITE_ORIGIN}/screener> and <${SITE_ORIGIN}/calls>.`,
};

/** The messages for one run in one channel: up to MAX_POSTS_PER_RUN, then one summary line for the rest. */
export function runMessages(events: AlertEvent[], channel: AlertChannel | "all" = "all"): string[] {
  const msgs = events.slice(0, MAX_POSTS_PER_RUN).map(eventText);
  const rest = events.length - MAX_POSTS_PER_RUN;
  if (rest > 0) msgs.push(`…and ${rest} more this hour. ${SEE_ALL[channel]}`);
  return msgs;
}

export type AlertEnv = Record<string, string | undefined>;

/**
 * The webhook for each channel. DISCORD_CALLS_WEBHOOK_URL and DISCORD_BREAKOUTS_WEBHOOK_URL each
 * win for their own channel; the older DISCORD_ALERTS_WEBHOOK_URL covers whichever is not set,
 * so nothing goes quiet while the new channels are being set up.
 */
export function alertHooks(env: AlertEnv): Record<AlertChannel, string | null> {
  const pick = (k: string) => {
    const v = env[k]?.trim();
    return validWebhook(v) ? v : null;
  };
  const shared = pick("DISCORD_ALERTS_WEBHOOK_URL");
  return {
    calls: pick("DISCORD_CALLS_WEBHOOK_URL") ?? shared,
    breakouts: pick("DISCORD_BREAKOUTS_WEBHOOK_URL") ?? shared,
  };
}

/**
 * What to post where. Channels sharing one webhook get one combined list (Calls first, one cap);
 * separate channels each get their own cap, so Breakouts can never push Calls out.
 * Events for a channel with no webhook are dropped.
 */
export function plan(
  events: AlertEvent[],
  hooks: Record<AlertChannel, string | null>,
): { url: string; messages: string[] }[] {
  const calls = events.filter((e) => channelOf(e) === "calls");
  const breakouts = events.filter((e) => channelOf(e) === "breakouts");
  if (hooks.calls && hooks.calls === hooks.breakouts) {
    const all = [...calls, ...breakouts];
    return all.length ? [{ url: hooks.calls, messages: runMessages(all, "all") }] : [];
  }
  const out: { url: string; messages: string[] }[] = [];
  if (hooks.calls && calls.length)
    out.push({ url: hooks.calls, messages: runMessages(calls, "calls") });
  if (hooks.breakouts && breakouts.length)
    out.push({ url: hooks.breakouts, messages: runMessages(breakouts, "breakouts") });
  return out;
}

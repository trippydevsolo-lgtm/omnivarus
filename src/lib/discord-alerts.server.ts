// Posts Calls and Call grades, and new Breakouts, to the Omnivarus Discord through channel webhooks
// (one for Calls, one for Breakouts; the older shared webhook covers whichever is not set).
// Best effort: no webhook set, a Discord outage or a rate limit skips posting and never fails the job.
import { isAdult } from "@/lib/adult";
import {
  alertHooks,
  breakoutEvents,
  callEvents,
  plan,
  type AlertBreakout,
  type AlertChannel,
  type AlertCall,
  type AlertState,
} from "@/lib/discord-alerts";
import { classifySignal } from "@/lib/signals";

const STATE_KEY = "discord_alerts";
const CALL_COLS =
  "id, full_name, called_at, score, confidence, stars_at_call, stars_7d, checked_7d_at, stars_30d, checked_30d_at" as const;

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export async function post(url: string, content: string): Promise<"ok" | "stop"> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // No @everyone, @here, role or user pings, ever.
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(8_000),
    });
    return res.ok ? "ok" : "stop";
  } catch {
    return "stop";
  }
}

export async function postDiscordAlerts(
  now = Date.now(),
): Promise<{ posted: number; skipped?: string }> {
  const hooks = alertHooks(process.env);
  if (!hooks.calls && !hooks.breakouts) return { posted: 0, skipped: "no webhook" };
  try {
    const db = await admin();
    const [stateRow, calls, repos] = await Promise.all([
      db.from("site_settings").select("value").eq("key", STATE_KEY).maybeSingle(),
      db
        .from("calls")
        .select(CALL_COLS)
        .order("called_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(500),
      db
        .from("repos")
        .select(
          "full_name, description, topics, stars, momentum, v1h, v1h_measured, v24h, v24h_measured, v7d, v7d_measured",
        )
        .eq("flagged", false)
        .order("momentum", { ascending: false })
        .limit(300),
    ]);
    if (calls.error || repos.error || stateRow.error) return { posted: 0, skipped: "read failed" };

    const breakouts: AlertBreakout[] = (repos.data ?? [])
      .filter((r) => classifySignal(r) === "BREAKOUT" && !isAdult(r))
      .map((r) => ({
        full_name: r.full_name,
        stars: r.stars,
        v24h: r.v24h,
        v24h_measured: r.v24h_measured,
      }));
    const adultCall = new Set((repos.data ?? []).filter((r) => isAdult(r)).map((r) => r.full_name));
    const prev = stateRow.data?.value as AlertState | undefined;
    const stamp = new Date(now).toISOString();

    // First run after the webhook is set: remember what's already out there, post nothing.
    if (!prev?.cursor) {
      const seed = breakoutEvents(breakouts, {}, now);
      await save(db, { cursor: stamp, breakouts: seed.breakouts });
      return { posted: 0, skipped: "first run" };
    }

    const c = callEvents((calls.data ?? []) as AlertCall[], prev.cursor);
    const b = breakoutEvents(breakouts, prev.breakouts ?? {}, now);
    const events = [
      ...c.events.filter((e) => e.kind === "breakout" || !adultCall.has(e.call.full_name)),
      ...b.events,
    ];
    // Save first, so a crash mid-post can never post the same event twice.
    await save(db, { cursor: c.cursor, breakouts: b.breakouts });
    let posted = 0;
    // Each channel posts on its own: a Discord refusal in one never stops the other.
    for (const { url, messages } of plan(events, hooks)) {
      for (const msg of messages) {
        if ((await post(url, msg)) === "stop") break;
        posted += 1;
      }
    }
    return { posted };
  } catch {
    return { posted: 0, skipped: "error" };
  }
}

async function save(db: Awaited<ReturnType<typeof admin>>, value: AlertState) {
  await db
    .from("site_settings")
    .upsert({ key: STATE_KEY, value: value as never, updated_at: new Date().toISOString() });
}

/** Cool-down for the admin test buttons, per channel and server instance. */
export const TEST_ALERT_COOLDOWN_MS = 60_000;
const lastTestAt: Record<AlertChannel, number> = { calls: 0, breakouts: 0 };

export type TestAlertResult =
  | { result: "sent"; at: string; shared: boolean }
  | { result: "no webhook" }
  | { result: "discord refused" }
  | { result: "too soon"; retryInSeconds: number };

const TEST_NAME: Record<AlertChannel, string> = { calls: "Calls", breakouts: "Breakouts" };

/** Posts one clearly labelled test line to one channel, so an admin can see alerts reach it. */
export async function sendTestAlert(
  channel: AlertChannel = "calls",
  now = Date.now(),
): Promise<TestAlertResult> {
  const hooks = alertHooks(process.env);
  const url = hooks[channel];
  if (!url) return { result: "no webhook" };
  const wait = lastTestAt[channel] + TEST_ALERT_COOLDOWN_MS - now;
  if (wait > 0) return { result: "too soon", retryInSeconds: Math.ceil(wait / 1000) };
  lastTestAt[channel] = now;
  const at = new Date(now).toISOString();
  const text = `🧪 TEST ${TEST_NAME[channel]} alert from omnivarus.dev site controls, ${at.slice(0, 16).replace("T", " ")} UTC. Not a real ${channel === "calls" ? "Call" : "Breakout"}: nothing to act on.`;
  const shared = hooks.calls === hooks.breakouts;
  return (await post(url, text)) === "ok"
    ? { result: "sent", at, shared }
    : { result: "discord refused" };
}

export function resetTestAlertCooldown(): void {
  lastTestAt.calls = 0;
  lastTestAt.breakouts = 0;
}

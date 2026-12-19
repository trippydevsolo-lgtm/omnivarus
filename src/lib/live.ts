// Live updates over a websocket (Realtime broadcast). Pure, so it is tested.
//
// A ping only says "something of this kind changed": clients never trust or show its contents,
// they refetch their own data from the database. The channel is public, so anyone could send a
// ping; the worst a fake one can do is cause a throttled refetch. No user data travels on it.

export const LIVE_CHANNEL = "omnivarus-live";
export const LIVE_EVENT = "ping";

export const LIVE_KINDS = [
  "readings",
  "signals",
  "qday",
  "votes",
  "watch",
  "room",
  "roadmap",
] as const;
export type LiveKind = (typeof LIVE_KINDS)[number];
export type LivePing = { kind: LiveKind; room?: string };

const ROOM_RE = /^[a-z0-9:_./-]{1,120}$/i;

/** A ping from the channel, or null when it is not one we know. Extra fields are dropped. */
export function parseLivePing(payload: unknown): LivePing | null {
  if (!payload || typeof payload !== "object") return null;
  const { kind, room } = payload as { kind?: unknown; room?: unknown };
  if (typeof kind !== "string" || !(LIVE_KINDS as readonly string[]).includes(kind)) return null;
  const ping: LivePing = { kind: kind as LiveKind };
  if (kind === "room" && typeof room === "string" && ROOM_RE.test(room)) ping.room = room;
  return ping;
}

/** The query keys a ping makes stale. Only queries on screen refetch; the rest refetch when opened. */
export function keysFor(ping: LivePing): readonly (readonly string[])[] {
  switch (ping.kind) {
    case "readings":
    case "signals":
      return [["radar"]];
    case "qday":
      return [["pq"], ["radar"]];
    case "votes":
      return [
        ["community", "votes"],
        ["community", "public-counts"],
      ];
    case "watch":
      return [["community", "public-counts"]];
    case "room":
      return ping.room
        ? [
            ["community", "room", ping.room],
            ["community", "latest"],
          ]
        : [
            ["community", "room"],
            ["community", "latest"],
          ];
    case "roadmap":
      return [["roadmap"]];
  }
}

/** Fewest milliseconds between two refetches of the same kind on one device. */
export function minGap(kind: LiveKind): number {
  return kind === "readings" || kind === "signals" || kind === "qday" ? 60_000 : 5_000;
}

/** Throttle bucket: one per kind, and one per room for discussion pings. */
export const bucketOf = (ping: LivePing) => (ping.room ? `room:${ping.room}` : ping.kind);

/**
 * When a refetch for this bucket should run: now if the gap since the last one has passed,
 * otherwise at the end of the gap. Jitter (0 to 1) spreads the hourly ping over a few seconds
 * so every open tab does not hit the database in the same instant.
 */
export function runAt(last: number | undefined, now: number, gap: number, jitter = 0): number {
  const spread = Math.round(Math.min(1, Math.max(0, jitter)) * 3_000);
  if (last === undefined || now - last >= gap) return now + spread;
  return last + gap + spread;
}

/** After this long hidden, a tab drops its connection; it catches up when shown again. */
export const HIDDEN_DISCONNECT_MS = 120_000;

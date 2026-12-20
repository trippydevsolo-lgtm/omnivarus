import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";

import { getSupabase } from "@/integrations/supabase/lazy";
import {
  bucketOf,
  HIDDEN_DISCONNECT_MS,
  keysFor,
  LIVE_CHANNEL,
  LIVE_EVENT,
  minGap,
  parseLivePing,
  runAt,
  type LivePing,
} from "@/lib/live";

// One websocket per tab, shared by the whole app. See src/lib/live.ts for what a ping is.

export type LiveStatus = "off" | "connecting" | "live" | "offline";
type LiveState = { status: LiveStatus; lastUpdate: number | null };

let state: LiveState = { status: "off", lastUpdate: null };
const listeners = new Set<() => void>();
const set = (next: Partial<LiveState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER_STATE: LiveState = { status: "off", lastUpdate: null };

/** Connection status and when the last live update landed, for the status strip. */
export function useLiveStatus(): LiveState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );
}

let channel: RealtimeChannel | null = null;
const START_DELAY_MS = 4_000;

/** Tell other open tabs something changed. Sent only while connected; never carries user data. */
export function sendLivePing(ping: LivePing) {
  if (!channel || state.status !== "live") return;
  void channel.send({ type: "broadcast", event: LIVE_EVENT, payload: ping });
}

/** Mounted once in the root layout: keeps the socket open while the tab is visible. */
export function LiveSync() {
  const qc = useQueryClient();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const last = new Map<string, number>();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    let hiddenTimer: ReturnType<typeof setTimeout> | null = null;

    const refetch = (ping: LivePing) => {
      const bucket = bucketOf(ping);
      if (timers.has(bucket)) return;
      const now = Date.now();
      const at = runAt(last.get(bucket), now, minGap(ping.kind), Math.random());
      timers.set(
        bucket,
        setTimeout(() => {
          timers.delete(bucket);
          last.set(bucket, Date.now());
          for (const queryKey of keysFor(ping)) void qc.invalidateQueries({ queryKey });
          set({ lastUpdate: Date.now() });
        }, at - now),
      );
    };

    // The Supabase client loads on demand, so a disconnect can land before connect finishes.
    let wanted = false;
    const connect = () => {
      if (channel) return;
      wanted = true;
      set({ status: "connecting" });
      void getSupabase().then((supabase) => {
        if (channel || !wanted) return;
        channel = supabase
          .channel(LIVE_CHANNEL, { config: { broadcast: { self: false } } })
          .on("broadcast", { event: LIVE_EVENT }, ({ payload }) => {
            const ping = parseLivePing(payload);
            if (ping) refetch(ping);
          })
          .subscribe((status) => {
            if (status === "SUBSCRIBED") set({ status: "live" });
            else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
              set({ status: "offline" });
            else if (status === "CLOSED") set({ status: "off" });
          });
      });
    };
    const disconnect = () => {
      const pending = wanted && !channel;
      wanted = false;
      if (pending) set({ status: "off" });
      if (!channel) return;
      const c = channel;
      channel = null;
      void getSupabase().then((supabase) => supabase.removeChannel(c));
      set({ status: "off" });
    };

    const onVisibility = () => {
      if (document.hidden) {
        hiddenTimer = setTimeout(disconnect, HIDDEN_DISCONNECT_MS);
        return;
      }
      if (hiddenTimer) clearTimeout(hiddenTimer);
      hiddenTimer = null;
      if (!channel && started) {
        connect();
        // Catch up on anything missed while the socket was closed.
        refetch({ kind: "readings" });
      }
    };

    // Connect after the page has settled, so the socket never competes with first paint.
    let started = false;
    const start = setTimeout(() => {
      started = true;
      if (!document.hidden) connect();
      else hiddenTimer = setTimeout(disconnect, HIDDEN_DISCONNECT_MS);
    }, START_DELAY_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(start);
      document.removeEventListener("visibilitychange", onVisibility);
      if (hiddenTimer) clearTimeout(hiddenTimer);
      timers.forEach((t) => clearTimeout(t));
      disconnect();
    };
  }, [qc]);

  return null;
}

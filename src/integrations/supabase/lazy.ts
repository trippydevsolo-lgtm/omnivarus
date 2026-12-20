// Loads the Supabase client (about 200 KB of sign-in, database and realtime code) on first use
// instead of in the first page load. Every browser-side caller goes through getSupabase(), so
// the library is not in the initial bundle; it still loads right after hydration, because the
// root auth listener asks for it then. Server code keeps importing client.server.ts directly.
import type { supabase as Client } from "./client";

let pending: Promise<typeof Client> | null = null;

export function getSupabase(): Promise<typeof Client> {
  pending ??= import("./client").then((m) => m.supabase);
  return pending;
}

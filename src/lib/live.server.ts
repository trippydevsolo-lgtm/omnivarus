import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LIVE_CHANNEL, LIVE_EVENT, type LivePing } from "@/lib/live";

/** Tell open tabs that new data is in. Best effort: a failed ping never fails the job. */
export async function broadcastLive(ping: LivePing): Promise<boolean> {
  try {
    const channel = supabaseAdmin.channel(LIVE_CHANNEL);
    const res = await channel.httpSend(LIVE_EVENT, ping, { timeout: 5_000 });
    void supabaseAdmin.removeChannel(channel);
    return res.success === true;
  } catch {
    return false;
  }
}

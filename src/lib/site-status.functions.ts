import { createServerFn } from "@tanstack/react-start";

import { publicDb } from "./radar.server";
import { SITE_STATUS_OFF, maintenanceView, type SiteStatus } from "./site-status";

// Every page asks for this, so a completed answer is reused for 30 seconds per worker.
// A pending promise must never cross requests (see getOverview).
const STATUS_TTL_MS = 30_000;
let statusCache: { at: number; value: SiteStatus } | null = null;

/** Whether the maintenance banner is on. Never throws: a failed read shows no banner. */
export const getSiteStatus = createServerFn({ method: "GET" }).handler(async () => {
  if (statusCache && Date.now() - statusCache.at <= STATUS_TTL_MS) return statusCache.value;
  try {
    const { data, error } = await publicDb()
      .from("site_settings")
      .select("value")
      .eq("key", "maintenance")
      .maybeSingle();
    if (error) throw new Error(error.message);
    const value = maintenanceView(data?.value);
    statusCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    console.error("Site status read failed", error);
    return SITE_STATUS_OFF;
  }
});

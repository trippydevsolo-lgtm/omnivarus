// Maintenance banner rules. Pure: the stored setting in, what the banner shows out.
export const MAINTENANCE_MAX = 200;
export const MAINTENANCE_DEFAULT =
  "Omnivarus is being worked on right now. Some pages or numbers may be out of date for a short while.";

export type SiteStatus = { on: boolean; message: string };
export const SITE_STATUS_OFF: SiteStatus = { on: false, message: "" };

/** One line of plain text, at most MAINTENANCE_MAX characters. */
export function cleanMessage(text: unknown): string {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim().slice(0, MAINTENANCE_MAX);
}

/** Anything that isn't a clear "on" reads as off, so a broken or missing setting never shows a banner. */
export function maintenanceView(value: unknown): SiteStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return SITE_STATUS_OFF;
  const v = value as Record<string, unknown>;
  if (v["on"] !== true) return SITE_STATUS_OFF;
  return { on: true, message: cleanMessage(v["message"]) || MAINTENANCE_DEFAULT };
}

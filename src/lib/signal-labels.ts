/** The four signal labels as the Screener's ?label= filter takes them, in badge order. */
export const SIGNAL_LABELS = ["breakout", "climbing", "steady", "cooling"] as const;
export type SignalLabel = (typeof SIGNAL_LABELS)[number];

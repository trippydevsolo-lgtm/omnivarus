import { describe, expect, it } from "vitest";

import {
  batches,
  DISCOVERY_BATCH,
  DISCOVERY_GAP_SECONDS,
  DISCOVERY_RETRY_SECONDS,
  discoveryDue,
} from "@/lib/early.server";

describe("discovery lease", () => {
  const now = Date.parse("2026-12-24T14:25:00Z");

  it("runs when no sweep has ever finished", () => {
    expect(discoveryDue(null, now)).toBe(true);
  });

  it("waits a day after a finished sweep", () => {
    expect(discoveryDue(now - 3600_000, now)).toBe(false);
    expect(discoveryDue(now - DISCOVERY_GAP_SECONDS * 1000, now)).toBe(true);
  });

  it("is due after 19.5 hours, so a tick a few seconds early still runs", () => {
    expect(DISCOVERY_GAP_SECONDS).toBe(19.5 * 3600);
    expect(discoveryDue(now - 19.5 * 3600_000, now)).toBe(true);
    expect(discoveryDue(now - 19.5 * 3600_000 + 1, now)).toBe(false);
  });

  it("retries a cut-off attempt within the hour, not a day later", () => {
    expect(DISCOVERY_RETRY_SECONDS).toBeLessThanOrEqual(3600);
    expect(DISCOVERY_RETRY_SECONDS).toBeLessThan(DISCOVERY_GAP_SECONDS);
  });

  it("saves in small batches", () => {
    const rows = Array.from({ length: 191 }, (_, i) => i);
    const parts = batches(rows, DISCOVERY_BATCH);
    expect(parts.map((p) => p.length)).toEqual([50, 50, 50, 41]);
    expect(parts.flat()).toEqual(rows);
  });
});

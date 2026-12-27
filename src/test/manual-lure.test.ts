import { describe, expect, it, vi } from "vitest";

import type { GuardFlag } from "@/lib/guard";
import { saveFlags } from "@/lib/radar.server";

const db = vi.hoisted(() => {
  const update = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }));
  const insert = vi.fn(async () => ({ error: null }));
  const from = vi.fn((table: string) => (table === "repos" ? { update } : { insert }));
  return { from, update, insert };
});

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: db.from },
}));

describe("manual lure flags", () => {
  it("keeps a manually hidden repo flagged when the dossier recheck finds nothing", async () => {
    const manual: GuardFlag = {
      id: "manual-lure",
      label: "Hidden after a manual lure review",
      detail: "Confirmed by a manual review.",
    };

    await saveFlags(1512301627, [manual], [], {
      fullName: "ThornMinister31/Lossless-Scaling-Desktop",
      source: "Dossier check (README, files, activity)",
    });

    // No write: the stored flagged=true and manual-lure reason remain untouched.
    expect(db.from).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from "vitest";

import { readReasons } from "@/components/call-why";
import { BACKUP_TABLES } from "@/lib/drive-backup";

describe("Why it was called", () => {
  it("reads the saved reasons and never invents them", () => {
    expect(readReasons(null)).toBeNull();
    expect(readReasons({ f: { hnPoints: 12 } })).toBeNull();
    const r = readReasons({ f: { hnPoints: 12, notableNames: "x" }, p: { hn: 4 } });
    expect(r?.f.notableNames).toEqual([]);
    expect(r?.p).toEqual({ hn: 4 });
  });

  it("backs up the evidence history by day", () => {
    const t = BACKUP_TABLES.find((b) => b.table === "evidence_daily");
    expect(t?.byDay).toBe(true);
  });
});

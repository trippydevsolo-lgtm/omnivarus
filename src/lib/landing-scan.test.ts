import { describe, expect, it } from "vitest";

import { pickLandingScan } from "./landing-scan";

const row = (id: number, hits: number, pqc = 0) => ({
  repo_id: id,
  full_name: `o/r${id}`,
  score: 70,
  scanned_at: "2027-01-02T00:00:00Z",
  families: [
    { id: "rsa", label: "RSA", hits },
    { id: "ecc", label: "ECC", hits: hits * 2 },
    { id: "dh", label: "DH", hits: 0 },
  ],
  pqc: [{ id: "mlkem", label: "ML-KEM", hits: pqc }],
  codeSearched: null,
});

describe("pickLandingScan", () => {
  it("skips repos the radar would not show", () => {
    expect(pickLandingScan([row(1, 3), row(2, 3)], new Set([2]))?.fullName).toBe("o/r2");
  });
  it("skips scans that found nothing to show", () => {
    expect(pickLandingScan([row(1, 0), row(2, 1)], new Set([1, 2]))?.fullName).toBe("o/r2");
    expect(pickLandingScan([row(1, 0)], new Set([1]))).toBeNull();
  });
  it("lists found families most files first and drops empty ones", () => {
    const s = pickLandingScan([row(1, 2, 5)], new Set([1]));
    expect(s?.families.map((f) => f.id)).toEqual(["ecc", "rsa"]);
    expect(s?.pqc.map((f) => f.id)).toEqual(["mlkem"]);
    expect(s?.codeSearched).toBe(true);
  });
});

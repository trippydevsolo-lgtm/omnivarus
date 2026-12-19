import { describe, expect, it } from "vitest";

import { CHROME_P256_CUTOFF, curveWatch, pqcEvidence } from "@/lib/evidence";
import { pqScore } from "@/lib/pq";

const fam = (id: string, hits: number) => ({ id, label: id, hits });

describe("pqcEvidence", () => {
  it("is none with no post-quantum names or libraries", () => {
    expect(pqcEvidence({ pqc: [fam("mlkem", 0)], crypto: [] }).level).toBe("none");
  });
  it("a name in the files is only Mentioned", () => {
    const e = pqcEvidence({ pqc: [fam("mlkem", 12)], crypto: [{ kind: "vulnerable" }] });
    expect(e.level).toBe("mentioned");
    expect(e.implemented).toBe(false);
  });
  it("a post-quantum dependency is Implemented, and counts as Mentioned too", () => {
    const e = pqcEvidence({ pqc: [], crypto: [{ kind: "pqc" }] });
    expect(e.level).toBe("implemented");
    expect(e.mentioned).toBe(true);
  });
  it("an upgradeable (mixed) library is not Implemented", () => {
    expect(pqcEvidence({ pqc: [], crypto: [{ kind: "mixed" }] }).level).toBe("none");
  });
  it("never reaches Verified or Adopted", () => {
    const e = pqcEvidence({ pqc: [fam("mlkem", 99), fam("mldsa", 99)], crypto: [{ kind: "pqc" }] });
    expect(e.verified).toBe(false);
    expect(e.adopted).toBeNull();
  });
  it("copes with missing stored fields", () => {
    expect(pqcEvidence({ pqc: null, crypto: undefined }).level).toBe("none");
  });
});

describe("curveWatch", () => {
  it("flags Ed25519 / X25519 in code as 256-bit", () => {
    expect(curveWatch({ families: [fam("curve25519", 3)], crypto: [] })).toBe("256");
  });
  it("flags a 256-bit curve dependency", () => {
    expect(curveWatch({ families: [], crypto: [{ name: "k256" }] })).toBe("256");
    expect(
      curveWatch({ families: [], crypto: [{ name: "github.com/btcsuite/btcd/btcec/v2" }] }),
    ).toBe("256");
  });
  it("ECDSA / ECDH with unknown size is only possible", () => {
    expect(curveWatch({ families: [fam("ecc", 5)], crypto: [] })).toBe("possible");
    expect(curveWatch({ families: [], crypto: [{ name: "@noble/curves" }] })).toBe("possible");
  });
  it("a P-384-only dependency is not flagged", () => {
    expect(curveWatch({ families: [fam("rsa", 4)], crypto: [{ name: "p384" }] })).toBeNull();
  });
  it("nothing found means no label", () => {
    expect(curveWatch({ families: [fam("ecc", 0), fam("curve25519", 0)], crypto: [] })).toBeNull();
  });
});

describe("labels never move the score", () => {
  it("pqScore ignores the curve watch", () => {
    const r = {
      families: [fam("curve25519", 3), fam("rsa", 2)],
      pqc: [{ id: "mlkem", label: "ML-KEM", hits: 1 }],
      deps: { total: 1, available: true, crypto: [] },
    };
    // 100 − 20 − 20 + 25: the same with or without a curve watch label.
    expect(pqScore(r)).toBe(85);
  });
  it("Chrome cut-off is 15 March 2027 00:00 UTC", () => {
    expect(new Date(CHROME_P256_CUTOFF).toISOString()).toBe("2027-03-15T00:00:00.000Z");
  });
});

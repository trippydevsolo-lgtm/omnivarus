import { describe, expect, it } from "vitest";

import {
  anomalies,
  audienceShape,
  integrityChecks,
  setupReadiness,
  stagnantSpike,
  trendingStreak,
} from "@/lib/dossier";
import {
  classifyDependency,
  migrationGuide,
  pqGrade,
  pqScore,
  type CodeSignal,
  type CryptoDep,
} from "@/lib/pq";

const sig = (id: string, hits: number): CodeSignal => ({ id, label: id, hits });
const dep = (name: string, kind: CryptoDep["kind"]): CryptoDep => ({
  name,
  ecosystem: "npm",
  version: "1.0.0",
  kind,
  note: "",
  replacement: "swap",
});
const noDeps = { total: 0, available: true, crypto: [] };

describe("crypto dependency lookup", () => {
  it("flags RSA and ECC libraries as quantum-vulnerable", () => {
    expect(classifyDependency("pkg:npm/node-rsa@1.1.1")?.kind).toBe("vulnerable");
    expect(classifyDependency("pkg:npm/elliptic@6.5.4")?.kind).toBe("vulnerable");
    expect(classifyDependency("pkg:pypi/ecdsa@0.19.0")?.kind).toBe("vulnerable");
    expect(classifyDependency("pkg:cargo/rsa@0.9.6")?.kind).toBe("vulnerable");
  });
  it("recognises ML-KEM / ML-DSA libraries, including scoped and prefixed names", () => {
    expect(classifyDependency("pkg:npm/%40noble/post-quantum@0.2.0")?.kind).toBe("pqc");
    expect(classifyDependency("pkg:cargo/ml-kem@0.2.1")?.kind).toBe("pqc");
    expect(classifyDependency("pkg:cargo/pqcrypto-kyber@0.8.1")?.kind).toBe("pqc");
    expect(classifyDependency("pkg:golang/github.com/cloudflare/circl@1.3.7")?.kind).toBe("pqc");
  });
  it("ignores unrelated packages", () => {
    expect(classifyDependency("pkg:npm/lodash@4.17.21")).toBeNull();
  });
});

describe("PQC readiness score", () => {
  it("is null when no public-key cryptography is found", () => {
    expect(pqScore({ families: [sig("rsa", 0)], pqc: [sig("mlkem", 0)], deps: noDeps })).toBeNull();
    expect(pqGrade(null)).toBe("No public-key crypto detected");
  });
  it("takes 20 off per vulnerable family and 5 per classical dependency (max 20)", () => {
    expect(
      pqScore({
        families: [sig("rsa", 3), sig("ecc", 1), sig("curve25519", 0)],
        pqc: [],
        deps: noDeps,
      }),
    ).toBe(60);
    const five = ["a", "b", "c", "d", "e"].map((n) => dep(n, "vulnerable"));
    expect(
      pqScore({
        families: [sig("rsa", 1)],
        pqc: [],
        deps: { total: 5, available: true, crypto: five },
      }),
    ).toBe(60);
  });
  it("adds 25 each for ML-KEM and ML-DSA support and 10 per PQC dependency, capped at 100", () => {
    expect(
      pqScore({
        families: [sig("rsa", 1), sig("ecc", 1), sig("curve25519", 1)],
        pqc: [sig("mlkem", 4)],
        deps: noDeps,
      }),
    ).toBe(65);
    expect(
      pqScore({
        families: [sig("rsa", 1)],
        pqc: [sig("mlkem", 1), sig("mldsa", 1)],
        deps: { total: 1, available: true, crypto: [dep("mlkem", "pqc")] },
      }),
    ).toBe(100);
  });
  it("grades by score", () => {
    expect(pqGrade(80)).toBe("PQC-ready");
    expect(pqGrade(55)).toBe("In transition");
    expect(pqGrade(54)).toBe("Not ready");
  });
});

describe("migration guide", () => {
  it("suggests ML-KEM and ML-DSA replacements per finding and skips PQC libraries", () => {
    const guide = migrationGuide({
      families: [sig("rsa", 2), sig("ecc", 0)],
      deps: {
        total: 2,
        available: true,
        crypto: [dep("node-rsa", "vulnerable"), dep("mlkem", "pqc")],
      },
    });
    expect(guide.map((g) => g.finding)).toEqual([
      "RSA encryption / key transport",
      "RSA signatures",
      "node-rsa (npm)",
    ]);
    expect(guide[0]?.replacement).toContain("ML-KEM-768");
    expect(guide[1]?.replacement).toContain("ML-DSA-65");
  });
});

describe("dossier readings", () => {
  it("bands the builder ratio at 2% and 15%", () => {
    expect(audienceShape(1.9)).toBe("Bookmark-heavy");
    expect(audienceShape(10.3)).toBe("Mixed audience");
    expect(audienceShape(15.1)).toBe("Builder-heavy");
  });
  it("counts corroborating star-integrity checks", () => {
    const checks = integrityChecks({ gain24h: 2225, commits7d: 146, stars: 8900, forks: 917 });
    expect(checks.filter((c) => c.ok)).toHaveLength(3);
    expect(
      integrityChecks({ gain24h: null, commits7d: 0, stars: 1000, forks: 10 }).filter((c) => c.ok),
    ).toHaveLength(0);
  });
  it("flags a measured star spike only when the repo has been silent for 90+ days", () => {
    const base = { v24h: 6, v24hMeasured: true, v7d: 0, v7dMeasured: false };
    expect(stagnantSpike({ ...base, daysSincePush: 120 })).toBe(true);
    expect(stagnantSpike({ ...base, daysSincePush: 3 })).toBe(false);
    expect(stagnantSpike({ ...base, v24hMeasured: false, daysSincePush: 120 })).toBe(false);
  });
  it("estimates setup from root files", () => {
    expect(setupReadiness([{ path: "Cargo.toml", type: "file" }]).tool).toBe("cargo");
    expect(
      setupReadiness([
        { path: "docker-compose.yml", type: "file" },
        { path: "package.json", type: "file" },
      ]).label,
    ).toBe("Container ready");
    expect(setupReadiness([{ path: "src", type: "dir" }]).label).toBe("Manual setup");
  });
  it("counts the current streak of days with star gains", () => {
    const s = trendingStreak([
      { taken_at: "2026-12-10T10:00:00Z", stars: 100 },
      { taken_at: "2026-12-11T10:00:00Z", stars: 100 },
      { taken_at: "2026-12-12T10:00:00Z", stars: 120 },
      { taken_at: "2026-12-13T10:00:00Z", stars: 150 },
    ]);
    expect(s.streak).toBe(2);
    expect(s.activeDays).toBe(2);
    expect(s.observedDays).toBe(4);
  });
  it("raises review indicators only from measured readings", () => {
    const quiet = {
      stars: 8000,
      forks: 900,
      ageDays: 400,
      v24h: 2,
      v24hMeasured: true,
      v7d: 4,
      v7dMeasured: true,
      gain24h: 150,
      forkGain24h: 10,
      commits7d: 30,
      daysSincePush: 1,
    };
    expect(anomalies(quiet)).toEqual([]);
    expect(anomalies({ ...quiet, forks: 30 }).map((a) => a.id)).toEqual(["thin-forks"]);
    expect(anomalies({ ...quiet, v24h: 33.3 }).map((a) => a.id)).toEqual(["steep-24h"]);
    expect(anomalies({ ...quiet, v24h: 33.3, v24hMeasured: false })).toEqual([]);
    expect(anomalies({ ...quiet, v24h: 6, daysSincePush: 120 }).map((a) => a.id)).toEqual([
      "silent-spike",
    ]);
    expect(anomalies({ ...quiet, gain24h: 250, commits7d: 0 }).map((a) => a.id)).toEqual([
      "no-heartbeat",
    ]);
    expect(anomalies({ ...quiet, forkGain24h: 300 }).map((a) => a.id)).toEqual(["forks-lead"]);
    expect(anomalies({ ...quiet, ageDays: 9 }).map((a) => a.id)).toEqual(["fast-start"]);
  });
});

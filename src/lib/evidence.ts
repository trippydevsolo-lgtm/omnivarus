// Evidence ladder and the 256-bit curve watch for post-quantum scans.
// Client-safe pure rules, computed from a stored ScanResult: no new GitHub calls and no database change.
// The PQ score itself is unchanged; these are extra labels shown beside it.
import type { ScanResult } from "./pq";
import { msg } from "@/i18n/messages";

export type EvidenceLevel = "none" | "mentioned" | "implemented" | "verified" | "adopted";

export const EVIDENCE_STEPS = [
  {
    id: "mentioned",
    label: msg("Mentioned"),
    rule: msg(
      "ML-KEM, ML-DSA, Kyber or Dilithium appear in the repo's files. Docs, comments and tests count, so this alone proves nothing about use.",
    ),
  },
  {
    id: "implemented",
    label: msg("Implemented"),
    rule: msg(
      "The repo depends on a known post-quantum library, read from GitHub's dependency list, or is one of those known libraries itself (a short curated list). Any other library that writes its own ML-KEM stays at Mentioned here, because Omnivarus does not read source code.",
    ),
  },
  {
    id: "verified",
    label: msg("Verified"),
    rule: msg(
      "Independently tested. Omnivarus has no independent test source yet, so nothing reaches this step.",
    ),
  },
  {
    id: "adopted",
    label: msg("Adopted"),
    rule: msg("Measurable use across the ecosystem. Not measured yet."),
  },
] as const;

export type PqcEvidence = {
  level: EvidenceLevel;
  mentioned: boolean;
  implemented: boolean;
  /** True when Implemented comes from the repo being a known post-quantum library. */
  knownLibrary: boolean;
  /** Always false until an independent test source exists. */
  verified: false;
  /** Always null until ecosystem use is measured. */
  adopted: null;
};

/**
 * Repos that are themselves the post-quantum libraries pq.ts recognises as dependencies.
 * Curated by hand and kept short: a repo is added only when its packages are on that list.
 */
export const KNOWN_PQC_LIBRARY_REPOS: ReadonlySet<string> = new Set([
  "open-quantum-safe/liboqs",
  "open-quantum-safe/liboqs-go",
  "open-quantum-safe/liboqs-python",
  "paulmillr/noble-post-quantum",
  "cloudflare/circl",
]);

export const isKnownPqcLibrary = (repo: string | null | undefined) =>
  !!repo && KNOWN_PQC_LIBRARY_REPOS.has(repo.toLowerCase());

type EvidenceInput = {
  /** owner/name, so a known post-quantum library counts as implementing the standards itself. */
  repo?: string | null;
  pqc?: { hits: number }[] | null | undefined;
  crypto?: { kind: string }[] | null | undefined;
};

export function pqcEvidence(r: EvidenceInput): PqcEvidence {
  const knownLibrary = isKnownPqcLibrary(r.repo);
  const implemented = knownLibrary || (r.crypto ?? []).some((d) => d.kind === "pqc");
  const mentioned = implemented || (r.pqc ?? []).some((f) => f.hits > 0);
  return {
    level: implemented ? "implemented" : mentioned ? "mentioned" : "none",
    mentioned,
    implemented,
    knownLibrary,
    verified: false,
    adopted: null,
  };
}

export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  none: msg("None found"),
  mentioned: "Mentioned",
  implemented: "Implemented",
  verified: "Verified",
  adopted: "Adopted",
};

// ---- 256-bit curve watch -------------------------------------------------

/** Chrome stops trusting TLS chains with a P-256 CA key from this moment (Chrome Root Program, 3 Dec 2026). */
export const CHROME_P256_CUTOFF = Date.UTC(2027, 2, 15);

/** Dependencies (lowercase, as classified by pq.ts) built on a 256-bit curve. */
const CURVE_256_DEPS = new Set([
  "secp256k1",
  "@noble/secp256k1",
  "@noble/ed25519",
  "ed25519",
  "tweetnacl",
  "libsodium-wrappers",
  "pynacl",
  "coincurve",
  "eth-keys",
  "p256",
  "k256",
  "ed25519-dalek",
  "x25519-dalek",
  "curve25519-dalek",
  "sodiumoxide",
  "filippo.io/edwards25519",
  "nsec.cryptography",
  "rbnacl",
]);
const CURVE_256_PREFIXES = [
  "github.com/btcsuite/btcd/btcec",
  "github.com/decred/dcrd/dcrec/secp256k1",
];
/** Elliptic-curve libraries that support several curve sizes. */
const CURVE_ANY_DEPS = new Set(["elliptic", "@noble/curves", "ecdsa"]);

export type CurveWatch = "256" | "possible" | null;

type CurveInput = {
  families?: { id: string; hits: number }[] | null | undefined;
  crypto?: { name: string }[] | null | undefined;
};

/**
 * "256": Ed25519 / X25519 found in code, or a dependency built on a 256-bit curve.
 * "possible": ECDSA / ECDH found (curve size unknown), or a multi-curve library.
 * A precaution label only: it never changes the score.
 */
export function curveWatch(r: CurveInput): CurveWatch {
  const hit = (id: string) => (r.families ?? []).some((f) => f.id === id && f.hits > 0);
  const names = (r.crypto ?? []).map((d) => d.name.toLowerCase());
  const dep256 = names.some(
    (n) => CURVE_256_DEPS.has(n) || CURVE_256_PREFIXES.some((p) => n.startsWith(p)),
  );
  if (hit("curve25519") || dep256) return "256";
  if (hit("ecc") || names.some((n) => CURVE_ANY_DEPS.has(n))) return "possible";
  return null;
}

export const CURVE_WATCH_LABEL: Record<Exclude<CurveWatch, null>, string> = {
  "256": msg("256-bit curve: under watch"),
  possible: msg("Possible 256-bit curve: under watch"),
};

export const CURVE_WATCH_NOTE = msg(
  "Since December 2026 the NSA, Chrome and Germany's BSI have advised moving off 256-bit elliptic curves as a precaution. Nothing public shows them broken. This label does not change the score.",
);

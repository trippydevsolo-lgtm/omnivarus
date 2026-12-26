// Post-quantum readiness rules: which libraries and algorithms count, how the score is built and what to migrate to.
// Client-safe: used by the scanner on the server and by the result page.
import { msg } from "@/i18n/messages";

export type DepKind = "vulnerable" | "pqc" | "mixed";

type KbEntry = { eco: string; names: string[]; kind: DepKind; note: string; replacement: string };

const SIG = msg(
  "Move signatures to ML-DSA-65 (FIPS 204); SLH-DSA (FIPS 205) where a hash-based scheme is preferred.",
);
const KEX = msg(
  "Move key exchange to ML-KEM-768 (FIPS 203), ideally hybrid with X25519 during the transition.",
);
const BOTH = `${KEX} ${SIG}`;
const JWT = msg(
  "Plan for ML-DSA token signatures (JOSE/COSE drafts); keep RS/ES/EdDSA only for short-lived tokens meanwhile.",
);
const KEEP = msg(
  "Already offers post-quantum algorithms — make sure they are the ones actually in use.",
);

// Names are lowercase. A trailing * matches a prefix.
const KB: KbEntry[] = [
  {
    eco: "npm",
    names: ["node-rsa", "jsrsasign", "node-forge", "openpgp", "sshpk"],
    kind: "vulnerable",
    note: msg("RSA / classical public-key toolkit"),
    replacement: BOTH,
  },
  {
    eco: "npm",
    names: [
      "elliptic",
      "secp256k1",
      "@noble/curves",
      "@noble/secp256k1",
      "@noble/ed25519",
      "tweetnacl",
      "libsodium-wrappers",
      "ed25519",
    ],
    kind: "vulnerable",
    note: msg("Elliptic-curve signatures or key exchange"),
    replacement: BOTH,
  },
  {
    eco: "npm",
    names: ["jsonwebtoken", "jwks-rsa", "jws"],
    kind: "vulnerable",
    note: msg("JWT signing with RSA / ECDSA"),
    replacement: JWT,
  },
  {
    eco: "npm",
    names: ["jose"],
    kind: "mixed",
    note: msg("JOSE toolkit: classical by default, ML-DSA support in recent versions"),
    replacement: JWT,
  },
  {
    eco: "npm",
    names: [
      "@noble/post-quantum",
      "mlkem",
      "crystals-kyber",
      "pqc-kyber",
      "dilithium-crystals",
      "@openforge-sh/liboqs",
      "pqclean",
    ],
    kind: "pqc",
    note: msg("Post-quantum algorithms (ML-KEM / ML-DSA)"),
    replacement: KEEP,
  },
  {
    eco: "pypi",
    names: [
      "rsa",
      "pycrypto",
      "pycryptodome",
      "pycryptodomex",
      "paramiko",
      "pyopenssl",
      "m2crypto",
    ],
    kind: "vulnerable",
    note: msg("RSA / classical public-key toolkit"),
    replacement: BOTH,
  },
  {
    eco: "pypi",
    names: ["ecdsa", "pynacl", "ed25519", "coincurve", "eth-keys"],
    kind: "vulnerable",
    note: msg("Elliptic-curve signatures or key exchange"),
    replacement: BOTH,
  },
  {
    eco: "pypi",
    names: ["pyjwt", "python-jose", "authlib", "jwcrypto"],
    kind: "vulnerable",
    note: msg("JWT signing with RSA / ECDSA"),
    replacement: JWT,
  },
  {
    eco: "pypi",
    names: ["cryptography"],
    kind: "mixed",
    note: msg(
      "General crypto library: mostly classical primitives; newer releases add ML-KEM / ML-DSA",
    ),
    replacement: BOTH,
  },
  {
    eco: "pypi",
    names: [
      "liboqs-python",
      "oqs",
      "pqcrypto",
      "kyber-py",
      "dilithium-py",
      "pqcrypto-kyber",
      "quantcrypt",
    ],
    kind: "pqc",
    note: msg("Post-quantum algorithms (ML-KEM / ML-DSA)"),
    replacement: KEEP,
  },
  {
    eco: "cargo",
    names: [
      "rsa",
      "ring",
      "p256",
      "p384",
      "p521",
      "k256",
      "ecdsa",
      "ed25519-dalek",
      "x25519-dalek",
      "curve25519-dalek",
      "secp256k1",
      "sodiumoxide",
      "jsonwebtoken",
    ],
    kind: "vulnerable",
    note: msg("RSA / elliptic-curve cryptography"),
    replacement: BOTH,
  },
  {
    eco: "cargo",
    names: ["openssl", "rustls", "aws-lc-rs", "boring"],
    kind: "mixed",
    note: msg(
      "TLS / crypto stack: classical by default, hybrid ML-KEM available in recent versions",
    ),
    replacement: msg(
      "Enable the hybrid X25519MLKEM768 key exchange and track ML-DSA certificate support.",
    ),
  },
  {
    eco: "cargo",
    names: [
      "ml-kem",
      "ml-dsa",
      "slh-dsa",
      "oqs",
      "pqcrypto*",
      "fips203",
      "fips204",
      "fips205",
      "pqc_kyber",
      "pqc_dilithium",
      "kyber",
    ],
    kind: "pqc",
    note: msg("Post-quantum algorithms (ML-KEM / ML-DSA)"),
    replacement: KEEP,
  },
  {
    eco: "golang",
    names: [
      "github.com/golang-jwt/jwt*",
      "github.com/dgrijalva/jwt-go",
      "github.com/lestrrat-go/jwx*",
      "github.com/go-jose/go-jose*",
    ],
    kind: "vulnerable",
    note: msg("JWT signing with RSA / ECDSA"),
    replacement: JWT,
  },
  {
    eco: "golang",
    names: [
      "github.com/btcsuite/btcd/btcec*",
      "github.com/decred/dcrd/dcrec/secp256k1*",
      "filippo.io/edwards25519",
      "github.com/protonmail/go-crypto",
    ],
    kind: "vulnerable",
    note: msg("Elliptic-curve signatures or key exchange"),
    replacement: BOTH,
  },
  {
    eco: "golang",
    names: ["golang.org/x/crypto"],
    kind: "mixed",
    note: msg(
      "Go extended crypto: classical primitives; ML-KEM lives in the standard library from Go 1.24",
    ),
    replacement: BOTH,
  },
  {
    eco: "golang",
    names: [
      "github.com/cloudflare/circl",
      "github.com/open-quantum-safe/liboqs-go",
      "filippo.io/mlkem768",
    ],
    kind: "pqc",
    note: msg("Post-quantum algorithms (ML-KEM / ML-DSA)"),
    replacement: KEEP,
  },
  {
    eco: "maven",
    names: [
      "com.nimbusds/nimbus-jose-jwt",
      "io.jsonwebtoken/jjwt*",
      "com.auth0/java-jwt",
      "com.jcraft/jsch",
    ],
    kind: "vulnerable",
    note: msg("RSA / ECDSA signing or key exchange"),
    replacement: JWT,
  },
  {
    eco: "maven",
    names: ["org.bouncycastle/*"],
    kind: "mixed",
    note: msg("Bouncy Castle: classical by default, ML-KEM / ML-DSA from 1.79"),
    replacement: msg("Upgrade to 1.79+ and switch to its ML-KEM / ML-DSA providers."),
  },
  {
    eco: "gem",
    names: ["jwt", "rbnacl", "ed25519", "net-ssh", "ruby-jose"],
    kind: "vulnerable",
    note: msg("RSA / elliptic-curve cryptography"),
    replacement: BOTH,
  },
  {
    eco: "nuget",
    names: ["system.identitymodel.tokens.jwt", "nsec.cryptography", "jose-jwt"],
    kind: "vulnerable",
    note: msg("RSA / ECDSA signing"),
    replacement: JWT,
  },
  {
    eco: "nuget",
    names: ["bouncycastle.cryptography", "portable.bouncycastle"],
    kind: "mixed",
    note: msg("Bouncy Castle: classical by default, post-quantum algorithms in 2.5+"),
    replacement: msg("Upgrade and switch to its ML-KEM / ML-DSA implementations."),
  },
];

export type CryptoDep = {
  name: string;
  ecosystem: string;
  version: string | null;
  kind: DepKind;
  note: string;
  replacement: string;
};

/** Parses a package URL such as pkg:npm/%40noble/curves@1.4.0. */
export function parsePurl(
  purl: string,
): { eco: string; name: string; version: string | null } | null {
  const m = /^pkg:([a-z]+)\/([^@?#]+)(?:@([^?#]+))?/i.exec(purl);
  if (!m || !m[1] || !m[2]) return null;
  let name = m[2];
  let version = m[3] ?? null;
  try {
    name = decodeURIComponent(name);
    version = version ? decodeURIComponent(version) : null;
  } catch {
    return null;
  }
  return { eco: m[1].toLowerCase(), name: name.toLowerCase(), version };
}

/** Looks a dependency up in the crypto library list. */
export function classifyDependency(purl: string): CryptoDep | null {
  const p = parsePurl(purl);
  if (!p) return null;
  for (const entry of KB) {
    if (entry.eco !== p.eco) continue;
    const hit = entry.names.some((n) =>
      n.endsWith("*") ? p.name.startsWith(n.slice(0, -1)) : p.name === n,
    );
    if (hit) {
      return {
        name: p.name,
        ecosystem: p.eco,
        version: p.version,
        kind: entry.kind,
        note: entry.note,
        replacement: entry.replacement,
      };
    }
  }
  return null;
}

// Disclosure rule: stored and shown results hold counts only, never file paths, advisory text or package names.
export type CodeSignal = { id: string; label: string; hits: number };

// Each term is searched on its own: GitHub's code search does not combine OR terms reliably.
/** Code-search terms for quantum-vulnerable algorithm families. */
export const VULNERABLE_FAMILIES = [
  { id: "rsa", label: "RSA", terms: ["RSA"] },
  { id: "ecc", label: msg("Elliptic curves (ECDSA / ECDH)"), terms: ["ECDSA", "ECDH"] },
  { id: "curve25519", label: "Curve25519 (Ed25519 / X25519)", terms: ["Ed25519", "X25519"] },
] as const;

/** Code-search terms for NIST post-quantum standards. */
export const PQC_FAMILIES = [
  { id: "mlkem", label: msg("ML-KEM (Kyber) key exchange"), terms: ["ML-KEM", "Kyber"] },
  { id: "mldsa", label: "ML-DSA (Dilithium) signatures", terms: ["ML-DSA", "Dilithium"] },
] as const;

export type ScanResult = {
  families: CodeSignal[];
  pqc: CodeSignal[];
  codeSearched: boolean;
  deps: { total: number; available: boolean; crypto: CryptoDep[] };
  /** `malicious` counts dependencies in the OSV malicious-packages list ("MAL-" entries). */
  vulnerablePackages: { checked: number; affected: number; malicious?: number } | null;
  advisories: { severity: string }[] | null;
  securityPolicy: boolean;
  lastPushDays: number | null;
  archived: boolean;
};

export type PqGrade = "PQC-ready" | "In transition" | "Not ready" | "No public-key crypto detected";

/** With no post-quantum algorithm in code and no post-quantum dependency, a score cannot go above this ("Not ready"). */
export const NO_PQC_CAP = 50;

/** With post-quantum evidence that is thin or outweighed by classical crypto, a score cannot go above this ("In transition"). */
export const THIN_PQC_CAP = 79;

/** Fewest files naming ML-KEM / ML-DSA that count as broad use when no post-quantum library is a dependency. */
export const MIN_PQC_FILES = 3;

/** Which cap applied to a scan, for the report to explain it. */
export type PqCap = "none" | "no-pqc" | "thin-pqc" | "classical-dominant";

/**
 * Why a scan's score is held down, if it is. "no-pqc": nothing post-quantum at all. "thin-pqc":
 * post-quantum names in fewer than MIN_PQC_FILES files and no post-quantum library. "classical-dominant":
 * more files name classical algorithms than post-quantum ones, so most of the code still uses
 * quantum-vulnerable crypto. Only "none" allows the PQC-ready grade.
 */
export function pqCap(r: Pick<ScanResult, "families" | "pqc" | "deps">): PqCap {
  const pqcFamilies = r.pqc.filter((f) => f.hits > 0).length;
  const pqcDeps = r.deps.crypto.filter((d) => d.kind === "pqc").length;
  if (pqcFamilies + pqcDeps === 0) return "no-pqc";
  const pqcHits = r.pqc.reduce((n, f) => n + Math.max(0, f.hits), 0);
  const classicalHits = r.families.reduce((n, f) => n + Math.max(0, f.hits), 0);
  if (pqcDeps === 0 && pqcHits < MIN_PQC_FILES) return "thin-pqc";
  if (classicalHits > pqcHits) return "classical-dominant";
  return "none";
}

/**
 * Readiness score, 0-100, or null when no public-key cryptography was found.
 * Starts at 100; −20 per quantum-vulnerable family seen in code; −5 per classical-only crypto
 * dependency (max −20); +25 for ML-KEM in code; +25 for ML-DSA / SLH-DSA in code; +10 per
 * post-quantum dependency (max +20). Then capped (see pqCap): NO_PQC_CAP without any post-quantum
 * evidence, THIN_PQC_CAP when that evidence is thin or classical crypto still outweighs it, so
 * PQC-ready needs broad post-quantum use, not one file naming ML-KEM.
 */
export function pqScore(
  r: Pick<ScanResult, "families" | "pqc" | "deps"> & { codeSearched?: boolean },
): number | null {
  // A partial code search drops failed families, which would lift the score. No number until every search returned.
  if (r.codeSearched === false) return null;
  const vulnerableFamilies = r.families.filter((f) => f.hits > 0).length;
  const pqcFamilies = r.pqc.filter((f) => f.hits > 0).length;
  const classicalDeps = r.deps.crypto.filter((d) => d.kind === "vulnerable").length;
  const pqcDeps = r.deps.crypto.filter((d) => d.kind === "pqc").length;
  if (vulnerableFamilies + pqcFamilies + r.deps.crypto.length === 0) return null;
  const score =
    100 -
    20 * vulnerableFamilies -
    Math.min(20, 5 * classicalDeps) +
    25 * pqcFamilies +
    Math.min(20, 10 * pqcDeps);
  const which = pqCap(r);
  const cap = which === "no-pqc" ? NO_PQC_CAP : which === "none" ? 100 : THIN_PQC_CAP;
  return Math.max(0, Math.min(cap, score));
}

/**
 * The score for a stored report, worked out again from its findings so a report saved under an
 * older rule reads the same as a new one. Falls back to the saved number if the findings are unreadable.
 */
export function storedScore(result: unknown, saved: number | null): number | null {
  const r = result as Partial<ScanResult> | null | undefined;
  if (!r || !Array.isArray(r.families) || !Array.isArray(r.pqc)) return saved;
  // Older projections sometimes omit deps.crypto; treat that as no crypto libraries rather than
  // falling back to a saved score that may pre-date the current caps.
  const crypto = Array.isArray(r.deps?.crypto) ? r.deps.crypto : [];
  return pqScore({
    families: r.families,
    pqc: r.pqc,
    deps: { total: r.deps?.total ?? 0, available: r.deps?.available ?? false, crypto },
    ...(r.codeSearched === undefined ? {} : { codeSearched: r.codeSearched }),
  });
}

/** Signed-in visitors can replace a report once it is this old. Reports are not deleted. */
export const RESCAN_AFTER_HOURS = 24;

/** How old a report is, in plain words, and whether it is past the rescan age. */
export function scanAge(scannedAt: string, now: number): { label: string; stale: boolean } {
  const hours = Math.max(0, Math.floor((now - new Date(scannedAt).getTime()) / 3_600_000));
  const days = Math.floor(hours / 24);
  const label =
    hours < 1
      ? msg("under an hour ago")
      : hours < 24
        ? `${hours} ${hours === 1 ? "hour" : "hours"} ago`
        : `${days} ${days === 1 ? "day" : "days"} ago`;
  return { label, stale: hours >= RESCAN_AFTER_HOURS };
}

/** "today", "1 day ago", "12 days ago". */
export function daysAgoLabel(days: number): string {
  return days <= 0 ? "today" : `${days} ${days === 1 ? "day" : "days"} ago`;
}

export function pqGrade(score: number | null): PqGrade {
  if (score === null) return msg("No public-key crypto detected");
  if (score >= 80) return "PQC-ready";
  if (score >= 55) return msg("In transition");
  return msg("Not ready");
}

/** Grade wording for a stored report. A partial code search is not "no public-key crypto". */
export function scanGrade(score: number | null, codeSearched?: boolean | null): string {
  if (codeSearched === false) return msg("Partly unavailable");
  return pqGrade(score);
}

export type GuideStep = { finding: string; replacement: string; standard: string };

const FAMILY_GUIDE: Record<string, GuideStep[]> = {
  rsa: [
    {
      finding: msg("RSA encryption / key transport"),
      replacement: msg("ML-KEM-768, hybrid with X25519 while clients catch up"),
      standard: "FIPS 203",
    },
    {
      finding: msg("RSA signatures"),
      replacement: msg("ML-DSA-65; SLH-DSA for long-lived roots and firmware"),
      standard: "FIPS 204 / 205",
    },
  ],
  ecc: [
    {
      finding: msg("ECDH key agreement"),
      replacement: msg("ML-KEM-768 in a hybrid exchange (X25519MLKEM768 in TLS 1.3)"),
      standard: "FIPS 203",
    },
    { finding: msg("ECDSA signatures"), replacement: "ML-DSA-65", standard: "FIPS 204" },
  ],
  curve25519: [
    {
      finding: msg("X25519 key agreement"),
      replacement: msg("Keep X25519 inside a hybrid with ML-KEM-768"),
      standard: "FIPS 203",
    },
    {
      finding: "Ed25519 signatures",
      replacement: msg("ML-DSA-65, or dual-sign during migration"),
      standard: "FIPS 204",
    },
  ],
};

/** Suggested replacements for each finding, most urgent first (key exchange before signatures). */
export function migrationGuide(r: Pick<ScanResult, "families" | "deps">): GuideStep[] {
  const steps = r.families.filter((f) => f.hits > 0).flatMap((f) => FAMILY_GUIDE[f.id] ?? []);
  for (const d of r.deps.crypto) {
    if (d.kind === "pqc") continue;
    steps.push({
      finding: `${d.name} (${d.ecosystem})`,
      replacement: d.replacement,
      standard: d.kind === "mixed" ? msg("Upgrade path") : msg("Library swap"),
    });
  }
  return steps;
}

/** Reports per page in the scanner's "Latest reports" list. */
export const REPORTS_PAGE_SIZE = 12;

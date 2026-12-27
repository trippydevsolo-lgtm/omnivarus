// Q-Day readiness: the hand-picked list of widely used crypto, auth and infrastructure libraries
// the leaderboard scans, and the pure rules for the scan queue, ranking and group averages.

export type QKind = "crypto" | "auth" | "infra";
export const KIND_LABEL: Record<QKind, string> = {
  crypto: "Crypto libraries",
  auth: "Auth and identity",
  infra: "Infrastructure",
};

/** A library is scanned again once its reading is this many days old. */
export const RESCAN_DAYS = 7;
/** A language or category shows an average only from this many scored libraries. */
export const MIN_GROUP = 3;

const lib = (language: string, kind: QKind, repos: string[]) =>
  repos.map((repo) => ({ repo, language, kind }));

export const QDAY_LIBRARIES = [
  ...lib("JavaScript", "crypto", [
    "digitalbazaar/forge",
    "paulmillr/noble-curves",
    "paulmillr/noble-post-quantum",
    "brix/crypto-js",
    "indutny/elliptic",
  ]),
  ...lib("JavaScript", "auth", [
    "panva/jose",
    "auth0/node-jsonwebtoken",
    "nextauthjs/next-auth",
    "jaredhanson/passport",
  ]),
  ...lib("Python", "crypto", [
    "pyca/cryptography",
    "Legrandin/pycryptodome",
    "pyca/pynacl",
    "paramiko/paramiko",
  ]),
  ...lib("Python", "auth", ["jpadilla/pyjwt", "authlib/authlib"]),
  ...lib("Python", "infra", ["certbot/certbot"]),
  ...lib("Go", "crypto", ["golang/crypto", "cloudflare/circl", "FiloSottile/age"]),
  ...lib("Go", "auth", ["golang-jwt/jwt", "ory/hydra", "smallstep/certificates"]),
  ...lib("Go", "infra", [
    "hashicorp/vault",
    "caddyserver/caddy",
    "kubernetes/kubernetes",
    "etcd-io/etcd",
    "traefik/traefik",
    "cert-manager/cert-manager",
    "sigstore/cosign",
    "tailscale/tailscale",
    "WireGuard/wireguard-go",
    "moby/moby",
  ]),
  ...lib("Rust", "crypto", [
    "rustls/rustls",
    "RustCrypto/RSA",
    "RustCrypto/KEMs",
    "briansmith/ring",
    "dalek-cryptography/curve25519-dalek",
    "aws/aws-lc-rs",
  ]),
  ...lib("Rust", "auth", ["Keats/jsonwebtoken"]),
  ...lib("Java", "crypto", ["bcgit/bc-java", "tink-crypto/tink-java"]),
  ...lib("Java", "auth", [
    "jwtk/jjwt",
    "auth0/java-jwt",
    "keycloak/keycloak",
    "spring-projects/spring-security",
  ]),
  ...lib("C/C++", "crypto", [
    "openssl/openssl",
    "jedisct1/libsodium",
    "Mbed-TLS/mbedtls",
    "wolfSSL/wolfssl",
    "open-quantum-safe/liboqs",
    "randombit/botan",
    "weidai11/cryptopp",
  ]),
  ...lib("C/C++", "infra", [
    "openssh/openssh-portable",
    "curl/curl",
    "nginx/nginx",
    "envoyproxy/envoy",
  ]),
  ...lib("C#", "crypto", ["bcgit/bc-csharp"]),
  ...lib("Ruby", "auth", ["jwt/ruby-jwt", "heartcombo/devise"]),
  ...lib("PHP", "crypto", ["phpseclib/phpseclib"]),
  ...lib("PHP", "auth", ["googleapis/php-jwt"]),
  ...lib("Swift", "crypto", ["apple/swift-crypto", "krzyzanowskim/CryptoSwift"]),
];

const DAY = 86_400_000;

/**
 * The next library to scan: one with no reading, or one whose reading is over RESCAN_DAYS old.
 * `slot` rotates the pick, so one library that cannot be scanned never blocks the rest.
 */
export function nextToScan(
  scannedAt: Map<string, number>,
  now: number,
  slot: number,
): string | null {
  const due = QDAY_LIBRARIES.filter((l) => {
    const at = scannedAt.get(l.repo.toLowerCase());
    return at === undefined || now - at > RESCAN_DAYS * DAY;
  });
  if (due.length === 0) return null;
  return due[((slot % due.length) + due.length) % due.length]!.repo;
}

/** Highest score first; libraries with no score (no public-key crypto found, or not scanned) last. */
export function rankBoard<
  T extends { repo: string; score: number | null; scannedAt: string | null },
>(rows: T[], asc = false): T[] {
  const tier = (r: T) => (r.score !== null ? 0 : r.scannedAt ? 1 : 2);
  const ranked = [...rows].sort(
    (a, b) => tier(a) - tier(b) || (b.score ?? 0) - (a.score ?? 0) || a.repo.localeCompare(b.repo),
  );
  if (!asc) return ranked;
  // Lowest scored first. Unscored and never-scanned libraries stay at the end, not the top.
  const scored = ranked.filter((r) => r.score !== null).reverse();
  const rest = ranked.filter((r) => r.score === null);
  return [...scored, ...rest];
}

/** Average score per group; null until MIN_GROUP libraries in the group have a score. */
export function groupReadiness(
  rows: { key: string; score: number | null }[],
): { key: string; scored: number; average: number | null }[] {
  const groups = new Map<string, number[]>();
  for (const r of rows) {
    const list = groups.get(r.key) ?? [];
    if (r.score !== null) list.push(r.score);
    groups.set(r.key, list);
  }
  return [...groups.entries()]
    .map(([key, scores]) => ({
      key,
      scored: scores.length,
      average:
        scores.length >= MIN_GROUP
          ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length)
          : null,
    }))
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.key.localeCompare(b.key));
}

// Adaptive People & risk tab: which safety panels match this repo, from evidence in its own files.
// Client-safe pure rules. Reuses the readings the panels already make (no extra GitHub reads beyond the
// shared dependency list), so the order and the "Built for this repo" block can never disagree with a panel.
// Display only: nothing here is stored, and nothing feeds any score, label, Call or flag.
// Disclosure rule as everywhere: counts and library families, never file paths or package names.
import { classifyDependency, parsePurl } from "./pq";
import { msg } from "@/i18n/messages";

/** Sign-in and token libraries. A match points to the Identity and passkeys panel. */
export const AUTH_FAMILIES: { label: string; deps: { eco: string; names: string[] }[] }[] = [
  {
    label: msg("JSON Web Tokens"),
    deps: [
      { eco: "npm", names: ["jsonwebtoken", "jose", "jwt-decode", "express-jwt"] },
      { eco: "pypi", names: ["pyjwt", "python-jose", "authlib", "djangorestframework-simplejwt"] },
      { eco: "golang", names: ["github.com/golang-jwt/jwt/v5", "github.com/golang-jwt/jwt/v4"] },
      { eco: "cargo", names: ["jsonwebtoken"] },
      { eco: "maven", names: ["io.jsonwebtoken/jjwt-api", "com.auth0/java-jwt"] },
    ],
  },
  {
    label: msg("OAuth and OpenID Connect"),
    deps: [
      { eco: "npm", names: ["openid-client", "oauth4webapi", "passport-oauth2", "@auth/core"] },
      { eco: "pypi", names: ["oauthlib", "requests-oauthlib", "authlib", "social-auth-core"] },
      { eco: "golang", names: ["golang.org/x/oauth2", "github.com/coreos/go-oidc/v3"] },
      { eco: "cargo", names: ["oauth2", "openidconnect"] },
    ],
  },
  {
    label: msg("Sign-in frameworks"),
    deps: [
      {
        eco: "npm",
        names: [
          "passport",
          "next-auth",
          "better-auth",
          "lucia",
          "@clerk/nextjs",
          "@supabase/auth-js",
        ],
      },
      { eco: "pypi", names: ["django-allauth", "flask-login", "fastapi-users", "django-otp"] },
      { eco: "gem", names: ["devise", "omniauth"] },
      { eco: "composer", names: ["laravel/sanctum", "laravel/passport"] },
    ],
  },
];

export type RepoFit = {
  /** Labels of the sign-in library families found in the dependency list. */
  authFamilies: string[];
  /** Crypto libraries the Q-Day scanner knows, counted, never named. */
  cryptoLibs: number;
  depsAvailable: boolean;
};

export function repoFit(purls: string[] | null): RepoFit {
  const deps = new Set<string>();
  let cryptoLibs = 0;
  const seenCrypto = new Set<string>();
  for (const purl of purls ?? []) {
    const p = parsePurl(purl);
    if (p) deps.add(`${p.eco}:${p.name.toLowerCase()}`);
    const c = classifyDependency(purl);
    if (c && !seenCrypto.has(`${c.ecosystem}:${c.name}`)) {
      seenCrypto.add(`${c.ecosystem}:${c.name}`);
      cryptoLibs++;
    }
  }
  const authFamilies = AUTH_FAMILIES.filter((f) =>
    f.deps.some((d) => d.names.some((n) => deps.has(`${d.eco}:${n.toLowerCase()}`))),
  ).map((f) => f.label);
  return { authFamilies, cryptoLibs, depsAvailable: purls !== null };
}

/** Panels that turn on or off with evidence. Supply chain, build integrity and secrets are always shown. */
export type FitId =
  "deps" | "infra" | "cpp" | "mobile" | "models" | "contracts" | "agent" | "identity";
export const FIT_ORDER: FitId[] = [
  "deps",
  "infra",
  "cpp",
  "mobile",
  "models",
  "contracts",
  "agent",
  "identity",
];

/** match: evidence found, shown first. none: checked and doesn't apply, collapsed. unknown: couldn't read, left in place. */
export type FitState = "match" | "none" | "unknown";
export type Evidence = { text: string; vars?: Record<string, string | number> };
export type FitRow = { id: FitId; state: FitState; evidence: Evidence[] };

type Ok<T> = ({ status: "ok" } & T) | { status: "error" } | undefined;
type Wrapped<T> = { status: "ok"; result: T } | { status: "error" } | undefined;

export type FitReadings = {
  deps: Ok<{ listed: number | null; pinned: number }>;
  infra: Ok<{ checked: boolean; read: Record<"docker" | "compose" | "k8s" | "terraform", number> }>;
  cpp: Ok<{ checked: boolean; applies: boolean; sources: number }>;
  mobile: Ok<{
    checked: boolean;
    applies: boolean;
    platforms: { android: boolean; ios: boolean };
    read: { manifest: number; plist: number };
  }>;
  models: Ok<{
    checked: boolean;
    applies: boolean;
    counts: { pickleFiles: number; safeFiles: number; notebooks: number; sourcesRead: number };
  }>;
  contracts: Ok<{
    checked: boolean;
    applies: boolean;
    counts: { contracts: number; frameworks: number };
  }>;
  agent: Wrapped<{ isAgent: boolean; frameworks: string[]; agentTopics: string[] }>;
  identity: Wrapped<{ implemented: boolean; mentioned: boolean }>;
  fit: { status: "ok"; result: RepoFit } | { status: "error" } | undefined;
};

const unknown = (id: FitId): FitRow => ({ id, state: "unknown", evidence: [] });
const plural = (n: number, one: string, many: string): Evidence => ({
  text: n === 1 ? one : many,
  vars: { n },
});

export function fitRows(r: FitReadings): FitRow[] {
  const rows: FitRow[] = [];

  const d = r.deps;
  if (!d || d.status !== "ok" || d.listed === null) rows.push(unknown("deps"));
  else if (d.pinned > 0)
    rows.push({
      id: "deps",
      state: "match",
      evidence: [
        plural(
          d.pinned,
          msg("1 pinned version in GitHub's dependency list"),
          msg("{n} pinned versions in GitHub's dependency list"),
        ),
      ],
    });
  else rows.push({ id: "deps", state: "none", evidence: [] });

  const i = r.infra;
  if (!i || i.status !== "ok" || !i.checked) rows.push(unknown("infra"));
  else {
    const ev: Evidence[] = [];
    if (i.read.docker) ev.push(plural(i.read.docker, msg("1 Dockerfile"), msg("{n} Dockerfiles")));
    if (i.read.compose)
      ev.push(plural(i.read.compose, msg("1 Compose file"), msg("{n} Compose files")));
    if (i.read.k8s)
      ev.push(plural(i.read.k8s, msg("1 Kubernetes workload"), msg("{n} Kubernetes workloads")));
    if (i.read.terraform)
      ev.push(plural(i.read.terraform, msg("1 Terraform file"), msg("{n} Terraform files")));
    rows.push({ id: "infra", state: ev.length ? "match" : "none", evidence: ev });
  }

  const c = r.cpp;
  if (!c || c.status !== "ok" || !c.checked) rows.push(unknown("cpp"));
  else
    rows.push({
      id: "cpp",
      state: c.applies ? "match" : "none",
      evidence: c.applies
        ? [plural(c.sources, msg("1 C or C++ source file"), msg("{n} C and C++ source files"))]
        : [],
    });

  const m = r.mobile;
  if (!m || m.status !== "ok" || !m.checked) rows.push(unknown("mobile"));
  else {
    const ev: Evidence[] = [];
    if (m.applies && m.platforms.android)
      ev.push(plural(m.read.manifest, msg("1 Android manifest"), msg("{n} Android manifests")));
    if (m.applies && m.platforms.ios)
      ev.push(
        m.read.plist
          ? plural(m.read.plist, msg("1 iOS Info.plist"), msg("{n} iOS Info.plist files"))
          : { text: msg("iOS entitlements") },
      );
    rows.push({ id: "mobile", state: m.applies ? "match" : "none", evidence: ev });
  }

  const md = r.models;
  if (!md || md.status !== "ok" || !md.checked) rows.push(unknown("models"));
  else {
    const ev: Evidence[] = [];
    if (md.applies && md.counts.pickleFiles)
      ev.push(
        plural(
          md.counts.pickleFiles,
          msg("1 pickle-based model or data file"),
          msg("{n} pickle-based model or data files"),
        ),
      );
    if (md.applies && md.counts.safeFiles)
      ev.push(
        plural(
          md.counts.safeFiles,
          msg("1 safer-format model file"),
          msg("{n} safer-format model files"),
        ),
      );
    if (md.applies && md.counts.notebooks)
      ev.push(plural(md.counts.notebooks, msg("1 notebook"), msg("{n} notebooks")));
    if (md.applies && !ev.length)
      ev.push({ text: msg("ML library imports in the Python files read") });
    rows.push({
      id: "models",
      state: md.applies ? "match" : "none",
      evidence: md.applies ? ev : [],
    });
  }

  const ct = r.contracts;
  if (!ct || ct.status !== "ok" || !ct.checked) rows.push(unknown("contracts"));
  else {
    const ev: Evidence[] = [];
    if (ct.applies && ct.counts.contracts)
      ev.push(
        plural(
          ct.counts.contracts,
          msg("1 smart contract source file"),
          msg("{n} smart contract source files"),
        ),
      );
    else if (ct.applies) ev.push({ text: msg("A smart contract framework project file") });
    rows.push({ id: "contracts", state: ct.applies ? "match" : "none", evidence: ev });
  }

  const a = r.agent;
  if (!a || a.status !== "ok") rows.push(unknown("agent"));
  else {
    const ev: Evidence[] = a.result.frameworks
      .slice(0, 3)
      .map((f) => ({ text: msg("{name} in the dependency list"), vars: { name: f } }));
    if (a.result.agentTopics.length)
      ev.push(plural(a.result.agentTopics.length, msg("1 agent topic"), msg("{n} agent topics")));
    rows.push({
      id: "agent",
      state: a.result.isAgent ? "match" : "none",
      evidence: a.result.isAgent ? ev : [],
    });
  }

  const p = r.identity;
  const f = r.fit?.status === "ok" ? r.fit.result : null;
  if ((!p || p.status !== "ok") && !f) rows.push(unknown("identity"));
  else {
    const ev: Evidence[] = [];
    if (p?.status === "ok" && p.result.implemented)
      ev.push({ text: msg("A passkey or WebAuthn library in the dependency list") });
    else if (p?.status === "ok" && p.result.mentioned)
      ev.push({ text: msg("The README or topics mention passkeys or passwordless sign-in") });
    for (const fam of f?.authFamilies ?? [])
      ev.push({ text: msg("{name} library in the dependency list"), vars: { name: fam } });
    rows.push({ id: "identity", state: ev.length ? "match" : "none", evidence: ev });
  }
  return rows;
}

/** True once every reading has answered (ok or error), so the tab reorders once, never panel by panel. */
export function fitSettled(r: FitReadings): boolean {
  return Object.values(r).every((v) => v !== undefined);
}

/** What each panel looked for, shown next to "doesn't apply" so the reader knows what was searched. */
export const FIT_SEARCHED: Record<FitId, string> = {
  deps: msg("Exact versions in GitHub's dependency list"),
  infra: msg(
    "Dockerfiles, Compose files, Kubernetes workloads and Terraform files outside tests and examples",
  ),
  cpp: msg("At least 3 C or C++ source files outside tests, examples and vendored code"),
  mobile: msg(
    "An Android manifest, Info.plist or entitlements file outside tests, examples and dependencies",
  ),
  models: msg(
    "Pickle, checkpoint, safetensors, ONNX or GGUF files, notebooks, or ML library imports in up to 30 Python files, outside tests",
  ),
  contracts: msg(
    "Solidity, Vyper, Move or Cairo sources, or a Foundry, Hardhat, Truffle, Anchor, Move or Scarb project file, outside dependencies",
  ),
  agent: msg("An agent framework or MCP SDK in the dependency list, or an agent topic"),
  identity: msg(
    "Passkey, WebAuthn, token, OAuth or sign-in libraries in the dependency list, or passkeys in the README",
  ),
};

export const FIT_TITLE: Record<FitId, string> = {
  deps: msg("Dependency safety"),
  infra: msg("Containers and infrastructure"),
  cpp: msg("C and C++ memory safety"),
  mobile: msg("Mobile app safety"),
  models: msg("Model and data files"),
  contracts: msg("Smart contract project hygiene"),
  agent: msg("AI and agent security"),
  identity: msg("Identity and passkeys"),
};

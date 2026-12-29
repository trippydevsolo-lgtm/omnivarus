// The sectors the radar sweeps. Each query is a GitHub search qualifier; a sector can have several.
export const SECTORS = [
  { name: "AI & Agents", queries: ["topic:ai-agents"] },
  // Only takes repos the broad AI & Agents or DevTools sectors would get, or nothing would: see topicSector.
  { name: "Coding Agents", queries: ["topic:claude-code", "topic:codex"] },
  { name: "LLMs", queries: ["topic:llm"] },
  { name: "DevTools", queries: ["topic:developer-tools"] },
  { name: "Frameworks", queries: ["topic:framework"] },
  { name: "Rust", queries: ["language:Rust"] },
  { name: "Go", queries: ["language:Go"] },
  { name: "Python", queries: ["language:Python"] },
  { name: "TypeScript", queries: ["language:TypeScript"] },
  { name: "Web3", queries: ["topic:blockchain"] },
  { name: "Cybersecurity", queries: ["topic:security"] },
  { name: "Databases", queries: ["topic:database"] },
  {
    name: "Cloud & Infra",
    queries: ["topic:kubernetes", "topic:infrastructure-as-code", "topic:terraform"],
  },
  { name: "Frontend", queries: ["topic:react"] },
  { name: "Mobile", queries: ["topic:android"] },
  { name: "GameDev", queries: ["topic:game-engine"] },
  { name: "Data & Analytics", queries: ["topic:data-science"] },
  // Before DevOps, so a monitoring tool tagged devops lands here.
  { name: "Observability", queries: ["topic:observability", "topic:monitoring"] },
  { name: "DevOps", queries: ["topic:devops"] },
  { name: "Self-hosted", queries: ["topic:self-hosted"] },
  { name: "Systems", queries: ["language:C"] },
  { name: "Creative Coding", queries: ["topic:creative-coding"] },
  {
    name: "Supply Chain",
    queries: ["topic:sbom", "topic:supply-chain-security", "topic:sigstore"],
  },
  {
    name: "AppSec & Scanners",
    queries: ["topic:sast", "topic:vulnerability-scanners", "topic:secret-scanning"],
  },
  {
    name: "Identity & Crypto",
    queries: ["topic:authentication", "topic:cryptography", "topic:secrets-management"],
  },
  // Proof assistants, verified code and model checkers. Last, so a sector named by another sweep topic wins.
  { name: "Formal Methods", queries: ["language:Lean", "topic:lean4"] },
  // Apps you install on a Mac, Windows or Linux computer. Last for the same reason: a security tool or a coding agent
  // that ships as a Mac app keeps its own sector.
  { name: "Desktop Apps", queries: ["topic:macos-app", "topic:desktop-app"] },
  // VPNs, tunnels, proxies, DNS resolvers and network monitors (29 Dec 2026). Last, so a repo that another sweep topic
  // names keeps that sector. Only vpn and wireguard are swept: proxy and dns also tag LLM gateways and deploy tools.
  { name: "Networking & VPN", queries: ["topic:vpn", "topic:wireguard"] },
] as const;

export const SECTOR_NAMES: readonly string[] = SECTORS.map((s) => s.name);

/** Every (sector, query) pair, in sweep order. */
export const SWEEP_TARGETS: readonly { sector: string; query: string }[] = SECTORS.flatMap((s) =>
  s.queries.map((query) => ({ sector: s.name, query })),
);

/** Hue used to colour a sector. Kept inside the yellow-green to cyan band so the palette stays restrained. */
export function sectorHue(sector: string): number {
  const i = SECTOR_NAMES.indexOf(sector);
  return i < 0 ? 152 : 95 + Math.round((i * 125) / (SECTORS.length - 1));
}

const TOPIC_ALIASES: Record<string, string> = {
  // Networking & VPN (29 Dec 2026). Only tags that name a network tool; proxy, dns, p2p and networking alone are left
  // out, because LLM proxies, domain tools, blockchains and libraries carry them too.
  tailscale: "Networking & VPN",
  ipsec: "Networking & VPN",
  "vpn-server": "Networking & VPN",
  "vpn-client": "Networking & VPN",
  socks5: "Networking & VPN",
  shadowsocks: "Networking & VPN",
  v2ray: "Networking & VPN",
  xray: "Networking & VPN",
  vless: "Networking & VPN",
  vmess: "Networking & VPN",
  "dns-resolver": "Networking & VPN",
  "dns-over-https": "Networking & VPN",
  "network-monitoring": "Networking & VPN",
  "packet-capture": "Networking & VPN",
  "kubernetes-networking": "Networking & VPN",
  ai: "AI & Agents",
  agents: "AI & Agents",
  "ai-agent": "AI & Agents",
  agent: "AI & Agents",
  mcp: "AI & Agents",
  llms: "LLMs",
  "large-language-models": "LLMs",
  rag: "LLMs",
  cli: "DevTools",
  security: "Cybersecurity",
  docker: "DevOps",
  nextjs: "Frontend",
  ios: "Mobile",
  gamedev: "GameDev",
  cursor: "Coding Agents",
  "coding-agent": "Coding Agents",
  "coding-agents": "Coding Agents",
  "ai-coding": "Coding Agents",
  "claude-code-plugin": "Coding Agents",
  "claude-skills": "Coding Agents",
  opencode: "Coding Agents",
  opentelemetry: "Observability",
  prometheus: "Observability",
  grafana: "Observability",
  apm: "Observability",
  tracing: "Observability",
  "distributed-tracing": "Observability",
  chatbot: "LLMs",
  "machine-learning": "Data & Analytics",
  "deep-learning": "Data & Analytics",
  jwt: "Identity & Crypto",
  jwk: "Identity & Crypto",
  jws: "Identity & Crypto",
  jwe: "Identity & Crypto",
  oauth: "Identity & Crypto",
  oauth2: "Identity & Crypto",
  oidc: "Identity & Crypto",
  tls: "Identity & Crypto",
  crypto: "Identity & Crypto",
  encryption: "Identity & Crypto",
  ecdsa: "Identity & Crypto",
  "elliptic-curves": "Identity & Crypto",
  bitcoin: "Web3",
  ethereum: "Web3",
  solidity: "Web3",
  unity: "GameDev",
  godot: "GameDev",
  "game-development": "GameDev",
  flutter: "Mobile",
  "react-native": "Mobile",
  swift: "Mobile",
  kotlin: "Mobile",
  vue: "Frontend",
  svelte: "Frontend",
  tailwindcss: "Frontend",
  css: "Frontend",
  postgresql: "Databases",
  sql: "Databases",
  redis: "Databases",
  "github-actions": "DevOps",
  "ci-cd": "DevOps",
  aws: "Cloud & Infra",
  angular: "Frontend",
  "design-systems": "Frontend",
  "ui-library": "Frontend",
  "ui-components": "Frontend",
  "component-library": "Frontend",
  containers: "DevOps",
  "full-text-search": "Databases",
  "search-engine": "Databases",
  "database-client": "Databases",
  "database-management": "Databases",
  postgres: "Databases",
  mysql: "Databases",
  sqlite: "Databases",
  mongodb: "Databases",
  firebase: "Databases",
  "security-tools": "Cybersecurity",
  cybersecurity: "Cybersecurity",
  infosec: "Cybersecurity",
  pentesting: "Cybersecurity",
  "agent-skills": "AI & Agents",
  // Added 25 Dec 2026 from a hand review of the Uncatalogued list.
  "agent-skill": "Coding Agents",
  "ai-agent-skills": "Coding Agents",
  "claude-code-skill": "Coding Agents",
  "claude-code-plugins": "Coding Agents",
  "codex-skill": "Coding Agents",
  "codex-cli": "Coding Agents",
  "ai-coding-agent": "Coding Agents",
  "web-framework": "Frameworks",
  webframework: "Frameworks",
  server: "Frameworks",
  nodejs: "Frameworks",
  runtime: "Systems",
  "javascript-runtime": "Systems",
  "build-tool": "DevTools",
  bundler: "DevTools",
  "module-bundler": "DevTools",
  compiler: "DevTools",
  webauthn: "Identity & Crypto",
  passkeys: "Identity & Crypto",
  fido2: "Identity & Crypto",
  passwordless: "Identity & Crypto",
  openwrt: "Self-hosted",
  luci: "Self-hosted",
  homelab: "Self-hosted",
  "self-hosting": "Self-hosted",
  glsl: "Creative Coding",
  shaders: "Creative Coding",
  shader: "Creative Coding",
  webgl: "Creative Coding",
  webgl2: "Creative Coding",
  threejs: "Creative Coding",
  "three-js": "Creative Coding",
  "generative-art": "Creative Coding",
  "procedural-generation": "Creative Coding",
  iphone: "Mobile",
  benchmarks: "Data & Analytics",
  dataset: "Data & Analytics",
  datasets: "Data & Analytics",
  // Added 28 Dec 2026 with the Formal Methods sector.
  lean: "Formal Methods",
  mathlib: "Formal Methods",
  "formal-verification": "Formal Methods",
  "formal-methods": "Formal Methods",
  "theorem-proving": "Formal Methods",
  "theorem-prover": "Formal Methods",
  "proof-assistant": "Formal Methods",
  autoformalization: "Formal Methods",
  coq: "Formal Methods",
  rocq: "Formal Methods",
  isabelle: "Formal Methods",
  agda: "Formal Methods",
  dafny: "Formal Methods",
  "tla-plus": "Formal Methods",
  tlaplus: "Formal Methods",
  "model-checking": "Formal Methods",
  // Added 28 Dec 2026 with the Desktop Apps sector. Only tags that say "an app"; macos or windows alone also
  // marks command-line tools and libraries that merely run there.
  "mac-app": "Desktop Apps",
  "macos-application": "Desktop Apps",
  "menu-bar-app": "Desktop Apps",
  "menubar-app": "Desktop Apps",
  "desktop-application": "Desktop Apps",
  "desktop-apps": "Desktop Apps",
  "electron-app": "Desktop Apps",
  "tauri-app": "Desktop Apps",
  "windows-app": "Desktop Apps",
  // Windows and cross-platform desktop UI stacks (system-lens: C# + wpf; CushtyUI: C# + desktop, 29 Dec).
  desktop: "Desktop Apps",
  "windows-desktop": "Desktop Apps",
  wpf: "Desktop Apps",
  winforms: "Desktop Apps",
  winui: "Desktop Apps",
  winui3: "Desktop Apps",
  avalonia: "Desktop Apps",
  avaloniaui: "Desktop Apps",
};

/** Languages that place a repo when no topic does. Only languages with one clear home; JavaScript, Java and C# stay unplaced. */
const LANGUAGE_ALIASES: Record<string, string> = {
  "C++": "Systems",
  Assembly: "Systems",
  Zig: "Systems",
  Swift: "Mobile",
  Kotlin: "Mobile",
  Dart: "Mobile",
  "Objective-C": "Mobile",
  Vue: "Frontend",
  Svelte: "Frontend",
  CSS: "Frontend",
  HTML: "Frontend",
  Shell: "DevOps",
  Dockerfile: "DevOps",
  HCL: "Cloud & Infra",
  Solidity: "Web3",
  "Jupyter Notebook": "Data & Analytics",
  R: "Data & Analytics",
  GDScript: "GameDev",
  Coq: "Formal Methods",
  Rocq: "Formal Methods",
  Isabelle: "Formal Methods",
  Agda: "Formal Methods",
  Dafny: "Formal Methods",
  TLA: "Formal Methods",
};

/**
 * Broad topics that many unrelated projects carry: a web server tagged `security`, a password manager tagged `docker`,
 * a remote-desktop app tagged `android`, a JavaScript runtime tagged `react`. One of these only counts when another of
 * the repo's topics points at the same sector.
 */
const WEAK_TOPICS: ReadonlySet<string> = new Set([
  "react",
  "android",
  "ios",
  "docker",
  "security",
  "database",
  "encryption",
  "tls",
  // A CSS or Swift tag alone doesn't make a web frontend or a phone app (Electron, macOS apps).
  "css",
  "swift",
  // Many Node projects that aren't servers or frameworks carry these; they need a second Frameworks topic.
  "nodejs",
  "server",
]);

/** Topics that mark a desktop Mac app: Swift, Objective-C or Kotlin with one of these goes to Desktop Apps, not Mobile. */
const MAC_TOPICS: ReadonlySet<string> = new Set([
  "macos",
  "macos-app",
  "mac-app",
  "mac",
  "menu-bar-app",
  "menubar",
]);

function sectorOfTopic(t: string): string | undefined {
  return SECTORS.find((s) => s.queries.some((q) => q === `topic:${t}`))?.name ?? TOPIC_ALIASES[t];
}

/**
 * Sector named by a repo's own topics: a sector's sweep topic first, then an alias. A broad topic (WEAK_TOPICS)
 * only counts when another topic backs up its sector. Null when no topic fits.
 */
export function topicSector(topics: readonly string[]): string | null {
  const broad = broadTopicSector(topics);
  // `claude-code`, `codex` and `cursor` are often just a "works with" tag: a security tool or a game that ships a
  // Claude Code skill stays in its own sector. Coding Agents only takes repos the broad sectors would have got.
  if (broad === null || CODING_AGENTS_TAKES_FROM.has(broad)) {
    if (topics.some((t) => sectorOfTopic(t) === CODING_AGENTS)) return CODING_AGENTS;
  }
  return broad;
}

const CODING_AGENTS = "Coding Agents";
// Formal Methods too: an agent skill tagged formal-verification is still a coding-agent skill. Desktop Apps too: a
// Mac app for running Claude Code or Codex sessions is coding-agent tooling first.
const CODING_AGENTS_TAKES_FROM: ReadonlySet<string> = new Set([
  "AI & Agents",
  "DevTools",
  "Formal Methods",
  "Desktop Apps",
]);

function broadTopicSector(topics: readonly string[]): string | null {
  const unique = [...new Set(topics)];
  const counted = unique.filter((t) => {
    if (!WEAK_TOPICS.has(t)) return true;
    const sector = sectorOfTopic(t);
    return !!sector && unique.some((o) => o !== t && sectorOfTopic(o) === sector);
  });
  for (const s of SECTORS) {
    if (s.name === CODING_AGENTS) continue;
    if (s.queries.some((q) => q.startsWith("topic:") && counted.includes(q.slice(6))))
      return s.name;
  }
  for (const t of counted) {
    const alias = TOPIC_ALIASES[t];
    if (alias && alias !== CODING_AGENTS) return alias;
  }
  return null;
}

/**
 * Sector for a repo a sweep found. A language sweep (Rust, Go, Python, TypeScript, C, Lean) is only where the repo was
 * found, not what it is: its topics decide first and the language sector is the fallback. Topic sweeps keep their sector.
 */
export function sweepSector(
  sweep: { sector: string; query: string },
  topics: readonly string[],
  text: { name?: string | null; description?: string | null } = {},
): string | null {
  if (!sweep.query.startsWith("language:")) return sweep.sector;
  const byTopic = topicSector(topics);
  if (byTopic) return byTopic;
  if (sweep.sector === FORMAL_METHODS && !looksFormal(topics, text)) return null;
  return sweep.sector;
}

const FORMAL_METHODS = "Formal Methods";
const DESKTOP_APPS = "Desktop Apps";

/** Words that mark proofs or verification. Matched against topics, the repo name and its description. */
const FORMAL_SIGNAL =
  /(^|[^a-z])(lean\d*|mathlib\d*|proofs?|prover|proving|theorems?|lemmas?|axioms?|formal\w*|verif\w*|math\w*|coq|rocq|agda|isabelle|dafny|tla)([^a-z]|$)/i;

/**
 * Lean as a language alone is weak evidence: GitHub counts a C++ 3D-model loader that vendors Lean files as "Lean"
 * (tinyobjloader, 28 Dec). A Lean repo only lands in Formal Methods when its topics, name or description say proofs or
 * verification, or when it has no topics at all (a bare Lean repo is almost always proofs). Topics that point
 * somewhere else with no such word keep it out.
 */
export function looksFormal(
  topics: readonly string[],
  text: { name?: string | null; description?: string | null } = {},
): boolean {
  if (topics.length === 0) return true;
  if (topics.some((t) => FORMAL_SIGNAL.test(t))) return true;
  return [text.name, text.description].some((v) => !!v && FORMAL_SIGNAL.test(v));
}

/** Best-fit sector for a repo found outside the sector sweeps: topics first, then language. Null when nothing fits. */
export function guessSector(
  topics: readonly string[],
  language: string | null,
  text: { name?: string | null; description?: string | null } = {},
): string | null {
  const byTopic = topicSector(topics);
  if (byTopic) return byTopic;
  if (language) {
    for (const s of SECTORS) {
      if (s.queries.some((q) => q === `language:${language}`)) {
        if (s.name === FORMAL_METHODS && !looksFormal(topics, text)) return null;
        return s.name;
      }
    }
    const fromLanguage = LANGUAGE_ALIASES[language] ?? null;
    if (fromLanguage === FORMAL_METHODS && !looksFormal(topics, text)) return null;
    if (fromLanguage === "Mobile" && topics.some((t) => MAC_TOPICS.has(t))) return DESKTOP_APPS;
    return fromLanguage;
  }
  return null;
}

/** Folds a typed sector address ("rust", "ai-agents", "AI and Agents") to a comparable key. */
function sectorKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9+#]+/g, " ")
    .replace(/\band\b/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** The real sector name a loosely typed address means, or null when none matches exactly once. */
export function matchSectorName(raw: string): string | null {
  let typed: string;
  try {
    typed = decodeURIComponent(raw);
  } catch {
    typed = raw;
  }
  const key = sectorKey(typed);
  if (!key) return null;
  const hits = SECTOR_NAMES.filter((n) => sectorKey(n) === key);
  return hits.length === 1 ? hits[0]! : null;
}

/**
 * Sector for a repo a signed-in member adds by name (Add repo, the Q-Day scanner): the same
 * best fit as repos found any other way outside the sweeps. Null leaves it Uncatalogued, and the
 * database keeps any sector already on file, so a renamed repo we track keeps its place.
 */
export function memberAddSector(r: {
  topics?: readonly string[] | null;
  language: string | null;
  name?: string | null;
  description?: string | null;
}): string | null {
  return guessSector(r.topics ?? [], r.language, {
    name: r.name ?? null,
    description: r.description ?? null,
  });
}

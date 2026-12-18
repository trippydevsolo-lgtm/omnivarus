// The sectors the radar sweeps. Each query is a GitHub search qualifier; a sector can have several.
export const SECTORS = [
  { name: "AI & Agents", queries: ["topic:ai-agents"] },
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
  { name: "DevOps", queries: ["topic:devops", "topic:observability", "topic:monitoring"] },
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
};

/** Best-fit sector for a repo found outside the sector sweeps: topics first, then language. Null when nothing fits. */
export function guessSector(topics: readonly string[], language: string | null): string | null {
  for (const s of SECTORS) {
    if (s.queries.some((q) => q.startsWith("topic:") && topics.includes(q.slice(6)))) return s.name;
  }
  for (const t of topics) {
    const alias = TOPIC_ALIASES[t];
    if (alias) return alias;
  }
  if (language) {
    for (const s of SECTORS) {
      if (s.queries.some((q) => q === `language:${language}`)) return s.name;
    }
  }
  return null;
}

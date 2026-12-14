// The 20 sectors the radar sweeps. `query` is a GitHub search qualifier.
export const SECTORS = [
  { name: "AI & Agents", query: "topic:ai-agents" },
  { name: "LLMs", query: "topic:llm" },
  { name: "DevTools", query: "topic:developer-tools" },
  { name: "Frameworks", query: "topic:framework" },
  { name: "Rust", query: "language:Rust" },
  { name: "Go", query: "language:Go" },
  { name: "Python", query: "language:Python" },
  { name: "TypeScript", query: "language:TypeScript" },
  { name: "Web3", query: "topic:blockchain" },
  { name: "Cybersecurity", query: "topic:security" },
  { name: "Databases", query: "topic:database" },
  { name: "Cloud & Infra", query: "topic:kubernetes" },
  { name: "Frontend", query: "topic:react" },
  { name: "Mobile", query: "topic:android" },
  { name: "GameDev", query: "topic:game-engine" },
  { name: "Data & Analytics", query: "topic:data-science" },
  { name: "DevOps", query: "topic:devops" },
  { name: "Self-hosted", query: "topic:self-hosted" },
  { name: "Systems", query: "language:C" },
  { name: "Creative Coding", query: "topic:creative-coding" },
] as const;

export const SECTOR_NAMES: readonly string[] = SECTORS.map((s) => s.name);

/** Hue (0-360) used to colour a sector's blips and chips. */
export function sectorHue(sector: string): number {
  const i = SECTOR_NAMES.indexOf(sector);
  return i < 0 ? 128 : Math.round((i * 360) / SECTORS.length + 128) % 360;
}

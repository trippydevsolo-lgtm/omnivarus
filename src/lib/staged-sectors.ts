// Staged sectors: candidates for sector slots 28 to 40. Admin preview only.
// Nothing here sorts, moves, sweeps or scores a repo. The live sectors are in sectors.ts; a staged
// sector only becomes real when it is added there and its repos are moved by a reviewed change.

/** The most sectors Omnivarus will ever have. */
export const SECTOR_CEILING = 40;

export type StagedSector = {
  name: string;
  /** GitHub topics that would place a repo here. */
  topics: readonly string[];
  /** Repo languages that would place a repo here. */
  languages?: readonly string[];
  /** Why it might be dropped, shown on the preview. */
  caution?: string;
};

export const STAGED_SECTORS: readonly StagedSector[] = [
  { name: "Networking & VPN", topics: ["networking", "vpn", "proxy", "wireguard", "dns", "p2p"] },
  {
    name: "Learning & Lists",
    topics: [
      "awesome",
      "awesome-list",
      "tutorial",
      "tutorials",
      "learning",
      "interview",
      "roadmap",
    ],
  },
  {
    name: "Compilers & Languages",
    topics: ["compiler", "programming-language", "interpreter", "parser", "wasm", "webassembly"],
  },
  {
    name: "Video & Media",
    topics: ["video", "ffmpeg", "streaming", "media-server", "image-processing"],
  },
  {
    name: "Embedded & IoT",
    topics: ["embedded", "iot", "esp32", "arduino", "firmware", "microcontroller", "raspberry-pi"],
  },
  { name: "Audio & Music", topics: ["audio", "music", "dsp", "synthesizer", "vst", "speech"] },
  { name: "Computer Vision", topics: ["computer-vision", "opencv", "object-detection", "yolo"] },
  { name: "Finance & Trading", topics: ["trading", "finance", "fintech", "quant", "stock"] },
  {
    name: "Science & Research",
    topics: [
      "bioinformatics",
      "physics",
      "scientific-computing",
      "chemistry",
      "research",
      "simulation",
    ],
  },
  { name: "Design & UI Kits", topics: ["design-system", "ui-kit", "figma", "components", "icons"] },
  {
    name: "Testing & QA",
    topics: ["testing", "e2e-testing", "test-automation", "fuzzing", "unit-testing"],
  },
  { name: "Home Automation", topics: ["home-assistant", "home-automation", "smart-home"] },
  { name: "Robotics", topics: ["robotics", "ros", "ros2", "drone", "px4"] },
  {
    name: "JVM (Java & Kotlin)",
    topics: ["java", "kotlin", "spring-boot", "jvm"],
    languages: ["Java", "Kotlin"],
    caution: "Would split Android apps out of Mobile.",
  },
  {
    name: "Privacy",
    topics: ["privacy", "anonymity", "tor", "adblock"],
    caution: "A theme that overlaps Cybersecurity more than a field of its own.",
  },
  {
    name: "CLI & Terminal",
    topics: ["cli", "terminal", "tui", "shell", "command-line"],
    caution: "A form, not a field: it would pull from Coding Agents and DevTools.",
  },
];

export type StageRepo = {
  id: number;
  fullName: string;
  stars: number;
  sector: string | null;
  language: string | null;
  topics: readonly string[];
};

export function stagedMatches(s: StagedSector, r: StageRepo): boolean {
  if (r.language && s.languages?.includes(r.language)) return true;
  return r.topics.some((t) => s.topics.includes(t.toLowerCase()));
}

export type StagedPreview = {
  sector: StagedSector;
  repos: StageRepo[];
  big: number;
  unsorted: number;
  /** Live sectors the matches sit in now, most first. */
  from: { sector: string; count: number }[];
  /** Other staged sectors sharing repos with this one, most first. */
  overlaps: { name: string; count: number }[];
};

export function previewStaged(
  repos: readonly StageRepo[],
  staged: readonly StagedSector[] = STAGED_SECTORS,
): StagedPreview[] {
  const hits = staged.map((s) => repos.filter((r) => stagedMatches(s, r)));
  const ids = hits.map((h) => new Set(h.map((r) => r.id)));
  return staged.map((sector, i) => {
    const list = [...(hits[i] ?? [])].sort((a, b) => b.stars - a.stars);
    const from = new Map<string, number>();
    for (const r of list) {
      const k = r.sector ?? "Uncatalogued";
      from.set(k, (from.get(k) ?? 0) + 1);
    }
    const overlaps = staged
      .map((o, j) => ({
        name: o.name,
        count: j === i ? 0 : list.filter((r) => ids[j]?.has(r.id)).length,
      }))
      .filter((o) => o.count > 0)
      .sort((a, b) => b.count - a.count);
    return {
      sector,
      repos: list,
      big: list.filter((r) => r.stars >= 1000).length,
      unsorted: list.filter((r) => (r.sector ?? "Uncatalogued") === "Uncatalogued").length,
      from: [...from].map(([s, count]) => ({ sector: s, count })).sort((a, b) => b.count - a.count),
      overlaps,
    };
  });
}

/** Slots left under the ceiling, and how many staged sectors would have to go. */
export function slotsLeft(live: number, staged = STAGED_SECTORS.length) {
  const left = Math.max(0, SECTOR_CEILING - live);
  return { left, over: Math.max(0, staged - left) };
}

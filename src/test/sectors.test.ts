import { describe, expect, it } from "vitest";

import { SECTOR_NAMES, guessSector, sweepSector, topicSector } from "@/lib/sectors";
import { goTarget } from "@/lib/shortcuts";

describe("guessSector", () => {
  it("places a repo by a sector's own topic first", () => {
    expect(guessSector(["cryptography", "swift"], "Swift")).toBe("Identity & Crypto");
  });
  it("places a repo by a known topic alias", () => {
    expect(guessSector(["jwt"], "Java")).toBe("Identity & Crypto");
    expect(guessSector(["bitcoin"], null)).toBe("Web3");
  });
  it("falls back to a language with one clear home", () => {
    expect(guessSector([], "C++")).toBe("Systems");
    expect(guessSector(["windows"], "Swift")).toBe("Mobile");
    expect(guessSector([], "Rust")).toBe("Rust");
  });
  it("leaves a repo unplaced when nothing clearly fits", () => {
    expect(guessSector(["windows"], "JavaScript")).toBeNull();
    expect(guessSector([], "Java")).toBeNull();
    expect(guessSector([], null)).toBeNull();
  });
});

describe("goTarget", () => {
  it("maps the second key of a g shortcut to a page", () => {
    expect(goTarget("s")?.to).toBe("/screener");
    expect(goTarget("C")?.to).toBe("/calls");
    expect(goTarget("z")).toBeNull();
  });
});

describe("sweepSector", () => {
  it("lets topics place a repo a language sweep found", () => {
    expect(sweepSector({ sector: "Python", query: "language:Python" }, ["mcp", "python"])).toBe(
      "AI & Agents",
    );
    expect(sweepSector({ sector: "Go", query: "language:Go" }, ["kubernetes"])).toBe(
      "Cloud & Infra",
    );
    expect(sweepSector({ sector: "Systems", query: "language:C" }, ["database", "sqlite"])).toBe(
      "Databases",
    );
  });
  it("keeps the language sector when no topic fits", () => {
    expect(sweepSector({ sector: "Rust", query: "language:Rust" }, ["rust", "windows"])).toBe(
      "Rust",
    );
    expect(sweepSector({ sector: "TypeScript", query: "language:TypeScript" }, [])).toBe(
      "TypeScript",
    );
  });
  it("never moves a repo a topic sweep found", () => {
    expect(sweepSector({ sector: "Cybersecurity", query: "topic:security" }, ["llm"])).toBe(
      "Cybersecurity",
    );
  });
});

describe("topicSector", () => {
  it("ignores language", () => {
    expect(topicSector(["golang"])).toBeNull();
    expect(topicSector(["rag"])).toBe("LLMs");
  });
});

describe("broad topics", () => {
  it("don't place a repo on their own", () => {
    expect(topicSector(["bun", "javascript", "react", "rust"])).toBeNull();
    expect(topicSector(["bitwarden", "docker", "rust"])).toBeNull();
    expect(topicSector(["caddy", "http-server", "https", "tls", "security"])).toBeNull();
    expect(topicSector(["cloud-storage", "encryption", "go"])).toBeNull();
  });
  it("count when another topic backs them up", () => {
    expect(topicSector(["ai", "components", "nextjs", "react"])).toBe("Frontend");
    expect(topicSector(["containers", "docker", "go"])).toBe("DevOps");
    expect(topicSector(["ai", "database", "full-text-search"])).toBe("Databases");
    expect(topicSector(["security", "security-tools", "observability"])).toBe("Cybersecurity");
  });
  it("send coding-agent and monitoring repos to their own sectors", () => {
    expect(topicSector(["ai-agents", "claude-code", "cli"])).toBe("Coding Agents");
    expect(topicSector(["agent-skills", "cursor"])).toBe("Coding Agents");
    expect(topicSector(["developer-tools", "codex"])).toBe("Coding Agents");
    expect(topicSector(["devops", "monitoring", "prometheus"])).toBe("Observability");
    expect(topicSector(["apm", "distributed-tracing"])).toBe("Observability");
  });
  it("keep a 'works with Claude Code' tag from pulling repos out of their own sector", () => {
    expect(topicSector(["claude-code", "cybersecurity", "pentesting"])).toBe("Cybersecurity");
    expect(topicSector(["claude-code", "godot", "game-development"])).toBe("GameDev");
    expect(topicSector(["llm", "codex", "algorithmic-trading"])).toBe("LLMs");
  });
  it("leave specific topics alone", () => {
    expect(topicSector(["cli", "git", "terminal"])).toBe("DevTools");
    expect(topicSector(["kubernetes", "docker"])).toBe("Cloud & Infra");
  });
});

describe("rules from the 25 Dec Uncatalogued review", () => {
  it("place Node servers, bundlers and runtimes", () => {
    expect(topicSector(["express", "javascript", "nodejs", "server"])).toBe("Frameworks");
    expect(topicSector(["fastify", "nodejs", "webframework"])).toBe("Frameworks");
    expect(topicSector(["javascript", "node", "nodejs", "runtime"])).toBe("Systems");
    expect(topicSector(["build-tool", "javascript", "module-bundler"])).toBe("DevTools");
  });
  it("don't let a lone nodejs, css or swift tag decide", () => {
    expect(topicSector(["nodejs"])).toBeNull();
    expect(topicSector(["css", "electron"])).toBeNull();
    expect(topicSector(["swift", "music-player"])).toBeNull();
    expect(topicSector(["ios", "swift"])).toBe("Mobile");
  });
  it("place passkeys, OpenWrt themes, shaders and agent skills", () => {
    expect(topicSector(["fido2", "go", "passkeys", "security", "webauthn"])).toBe(
      "Identity & Crypto",
    );
    expect(topicSector(["luci", "openwrt", "router"])).toBe("Self-hosted");
    expect(topicSector(["glsl", "shaders", "webgl2"])).toBe("Creative Coding");
    expect(topicSector(["agent-skill", "claude-code-skill", "formal-methods"])).toBe(
      "Coding Agents",
    );
  });
  it("keep Mac apps out of Mobile", () => {
    // Since 28 Dec they go to Desktop Apps instead of staying unsorted.
    expect(guessSector(["macos", "menu-bar-app", "display"], "Swift")).toBe("Desktop Apps");
    expect(guessSector([], "Swift")).toBe("Mobile");
  });
});

describe("Formal Methods sector (28 Dec)", () => {
  it("is a sector with a Lean sweep, after the older sectors", () => {
    expect(SECTOR_NAMES).toContain("Formal Methods");
    expect(SECTOR_NAMES.at(-2)).toBe("Formal Methods");
    expect(SECTOR_NAMES).toHaveLength(27);
  });

  it("places proof and verification repos by topic", () => {
    expect(topicSector(["autoformalization", "formal-verification", "lean4", "mathlib"])).toBe(
      "Formal Methods",
    );
    expect(topicSector(["coq", "proof-assistant"])).toBe("Formal Methods");
    expect(topicSector(["tla-plus", "model-checking"])).toBe("Formal Methods");
  });

  it("places a Lean repo with no topics by its language", () => {
    expect(guessSector([], "Lean")).toBe("Formal Methods");
    expect(guessSector([], "Coq")).toBe("Formal Methods");
    expect(sweepSector({ sector: "Formal Methods", query: "language:Lean" }, [])).toBe(
      "Formal Methods",
    );
  });

  it("lets a stronger sector keep a repo that only mentions verification", () => {
    // An agent-security repo tagged formal-verification stays in AI & Agents.
    expect(topicSector(["ai-agents", "formal-verification", "security"])).toBe("AI & Agents");
    // An agent skill tagged formal-methods is still a Coding Agents skill.
    expect(
      topicSector(["agent-skill", "claude-code-skill", "formal-methods", "formal-verification"]),
    ).toBe("Coding Agents");
    // A Lean repo whose topics name another sector's sweep topic follows that topic.
    expect(
      sweepSector({ sector: "Formal Methods", query: "language:Lean" }, ["cryptography"]),
    ).toBe("Identity & Crypto");
  });
});

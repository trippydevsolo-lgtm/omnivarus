// AI and agent security: chapter 2 of the technology-watch plan, after supply chain.
// Client-safe pure rules. Inputs are read live (dependency list, README, topics, SECURITY.md) and never stored.
// Evidence ladder as on Q-Day: Mentioned (words in the README or topics) and Implemented (a known
// dependency). Verified stays empty: Omnivarus has no independent test source. Nothing here feeds any score.
import { parsePurl } from "./pq";
import { msg } from "@/i18n/messages";

type Dep = { eco: string; names: string[] };

/** Agent frameworks and MCP SDKs. A match makes the repo an agent repo. */
export const AGENT_FRAMEWORKS: { label: string; deps: Dep[] }[] = [
  {
    label: "MCP",
    deps: [
      { eco: "npm", names: ["@modelcontextprotocol/sdk"] },
      { eco: "pypi", names: ["mcp", "fastmcp"] },
      {
        eco: "golang",
        names: ["github.com/mark3labs/mcp-go", "github.com/modelcontextprotocol/go-sdk"],
      },
      { eco: "cargo", names: ["rmcp"] },
    ],
  },
  {
    label: "LangChain",
    deps: [
      { eco: "npm", names: ["langchain", "@langchain/core", "@langchain/langgraph"] },
      { eco: "pypi", names: ["langchain", "langchain-core", "langgraph"] },
    ],
  },
  {
    label: "LlamaIndex",
    deps: [
      { eco: "npm", names: ["llamaindex"] },
      { eco: "pypi", names: ["llama-index", "llama-index-core"] },
    ],
  },
  { label: "CrewAI", deps: [{ eco: "pypi", names: ["crewai"] }] },
  {
    label: "AutoGen",
    deps: [{ eco: "pypi", names: ["autogen", "pyautogen", "autogen-agentchat", "autogen-core"] }],
  },
  {
    label: msg("OpenAI Agents SDK"),
    deps: [
      { eco: "npm", names: ["@openai/agents"] },
      { eco: "pypi", names: ["openai-agents"] },
    ],
  },
  {
    label: msg("Claude Agent SDK"),
    deps: [
      { eco: "npm", names: ["@anthropic-ai/claude-agent-sdk"] },
      { eco: "pypi", names: ["claude-agent-sdk"] },
    ],
  },
  { label: msg("Vercel AI SDK"), deps: [{ eco: "npm", names: ["ai"] }] },
  { label: "Mastra", deps: [{ eco: "npm", names: ["@mastra/core"] }] },
  {
    label: msg("Semantic Kernel"),
    deps: [
      { eco: "pypi", names: ["semantic-kernel"] },
      { eco: "nuget", names: ["microsoft.semantickernel"] },
    ],
  },
  {
    label: msg("Pydantic AI"),
    deps: [{ eco: "pypi", names: ["pydantic-ai", "pydantic-ai-slim"] }],
  },
  { label: "smolagents", deps: [{ eco: "pypi", names: ["smolagents"] }] },
  { label: "Agno", deps: [{ eco: "pypi", names: ["agno"] }] },
  { label: msg("Google ADK"), deps: [{ eco: "pypi", names: ["google-adk"] }] },
  { label: "Haystack", deps: [{ eco: "pypi", names: ["haystack-ai"] }] },
  { label: "DSPy", deps: [{ eco: "pypi", names: ["dspy", "dspy-ai"] }] },
];

/** Topics that mark an agent repo when no framework dependency is found. */
export const AGENT_TOPICS = new Set([
  "ai-agent",
  "ai-agents",
  "agent",
  "agents",
  "agentic",
  "agentic-ai",
  "llm-agent",
  "llm-agents",
  "autonomous-agents",
  "multi-agent",
  "mcp",
  "mcp-server",
  "mcp-client",
  "model-context-protocol",
  "langchain",
  "langgraph",
  "crewai",
  "autogen",
  "computer-use",
  "browser-agent",
]);

/** README words that confirm a framework dependency is what the repo is about. */
export const AGENT_WORDS = /\b(?:ai agents?|agents?|agentic|mcp|model context protocol|llms?)\b/i;

export type SafeguardId = "permissions" | "sandbox" | "injection" | "audit" | "identity" | "human";

/** The six safeguards. Words are matched on whole-word boundaries, case-insensitive. */
export const SAFEGUARDS: {
  id: SafeguardId;
  label: string;
  what: string;
  words: RegExp[];
  deps: Dep[];
}[] = [
  {
    id: "permissions",
    label: msg("Tool permissions"),
    what: msg(
      "Limits which tools, files or commands the agent may use: allowlists, scopes, least privilege.",
    ),
    words: [
      /\btool (?:permissions?|allow-?lists?)\b/i,
      /\ballow-?list(?:ed)? tools?\b/i,
      /\bleast[- ]privilege\b/i,
      /\bpermission (?:model|system|prompts?|modes?)\b/i,
      /\bscoped (?:tokens?|permissions?|access)\b/i,
    ],
    deps: [],
  },
  {
    id: "sandbox",
    label: "Sandboxing",
    what: msg("Runs agent code or commands in an isolated sandbox, container or microVM."),
    words: [
      /\bsandbox(?:ed|ing|es)?\b/i,
      /\bmicro-?vms?\b/i,
      /\bgvisor\b/i,
      /\bfirecracker\b/i,
      /\bisolated (?:container|environment|execution)\b/i,
    ],
    deps: [
      { eco: "npm", names: ["e2b", "@e2b/code-interpreter", "@daytonaio/sdk"] },
      { eco: "pypi", names: ["e2b", "e2b-code-interpreter", "daytona-sdk", "llm-sandbox"] },
    ],
  },
  {
    id: "injection",
    label: msg("Prompt-injection defence"),
    what: msg("Guards against instructions hidden in web pages, files or tool output."),
    words: [
      /\bprompt[- ]injections?\b/i,
      /\bjailbreak (?:detection|protection|defen[cs]e)\b/i,
      /\bguardrails?\b/i,
      /\binput (?:filtering|sanitization|sanitisation)\b/i,
    ],
    deps: [
      {
        eco: "pypi",
        names: [
          "guardrails-ai",
          "nemoguardrails",
          "llm-guard",
          "rebuff",
          "lakera-chainguard",
          "llamafirewall",
        ],
      },
      { eco: "npm", names: ["@guardrails-ai/core", "rebuff"] },
    ],
  },
  {
    id: "audit",
    label: msg("Audit trail"),
    what: msg("Keeps a record of what the agent did: audit logs, traces of tool calls."),
    words: [
      /\baudit (?:logs?|logging|trails?)\b/i,
      /\btool[- ]call (?:logs?|logging|traces?|tracing)\b/i,
      /\bopentelemetry\b/i,
      /\bobservability\b/i,
    ],
    deps: [
      {
        eco: "pypi",
        names: ["langfuse", "opentelemetry-sdk", "arize-phoenix", "openllmetry", "traceloop-sdk"],
      },
      {
        eco: "npm",
        names: [
          "langfuse",
          "@opentelemetry/sdk-node",
          "@opentelemetry/api",
          "@traceloop/node-server-sdk",
        ],
      },
    ],
  },
  {
    id: "identity",
    label: msg("Agent identity and auth"),
    what: msg(
      "Agents and MCP servers authenticate with their own credentials: OAuth, scoped keys, workload identity.",
    ),
    words: [
      /\boauth ?2?(?:\.1)?\b/i,
      /\bworkload identit(?:y|ies)\b/i,
      /\bagent identit(?:y|ies)\b/i,
      /\bspiffe\b/i,
      /\bmtls\b/i,
    ],
    deps: [],
  },
  {
    id: "human",
    label: msg("Human approval"),
    what: msg(
      "Asks a person before risky actions: human in the loop, confirmations, approval steps.",
    ),
    words: [
      /\bhuman[- ]in[- ]the[- ]loop\b/i,
      /\bhitl\b/i,
      /\b(?:requires?|asks? for|user) (?:approval|confirmation)\b/i,
      /\bapproval (?:step|flow|gates?|prompts?)\b/i,
    ],
    deps: [],
  },
];

export type AgentSecInput = {
  /** Package URLs from GitHub's dependency graph, or null when GitHub has none. */
  purls: string[] | null;
  readme: string | null;
  topics: string[];
  securityPolicy: boolean;
  /** Where the policy was found: this repo, or the owner's default in their `.github` repo. */
  policySource?: "repo" | "org" | null;
};

export type SafeguardView = {
  id: SafeguardId;
  label: string;
  what: string;
  level: "none" | "mentioned" | "implemented";
};

export type AgentSec = {
  /** True when an agent framework, MCP SDK or agent topic is found. */
  isAgent: boolean;
  frameworks: string[];
  agentTopics: string[];
  depsAvailable: boolean;
  readmeRead: boolean;
  securityPolicy: boolean;
  policySource: "repo" | "org" | null;
  safeguards: SafeguardView[];
  /** Always false until an independent test source exists. */
  verified: false;
};

const key = (eco: string, name: string) => `${eco}:${name}`;

function depSet(purls: string[] | null): Set<string> {
  const s = new Set<string>();
  for (const purl of purls ?? []) {
    const p = parsePurl(purl);
    if (p) s.add(key(p.eco, p.name));
  }
  return s;
}

const hasAny = (deps: Set<string>, list: Dep[]) =>
  list.some((d) => d.names.some((n) => deps.has(key(d.eco, n.toLowerCase()))));

/** Strips code blocks and HTML so install snippets and badges are not read as claims. */
export function readmeProse(readme: string): string {
  return readme
    .slice(0, 200_000)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
}

export function agentSecurity(input: AgentSecInput): AgentSec {
  const deps = depSet(input.purls);
  const frameworks = AGENT_FRAMEWORKS.filter((f) => hasAny(deps, f.deps)).map((f) => f.label);
  const topics = input.topics.map((t) => t.toLowerCase());
  const agentTopics = topics.filter((t) => AGENT_TOPICS.has(t));
  const prose = input.readme ? readmeProse(input.readme) : "";
  const topicText = topics.join(" ").replace(/-/g, " ");
  const safeguards = SAFEGUARDS.map((s): SafeguardView => {
    const implemented = hasAny(deps, s.deps);
    const mentioned = s.words.some((w) => w.test(prose) || w.test(topicText));
    return {
      id: s.id,
      label: s.label,
      what: s.what,
      level: implemented ? "implemented" : mentioned ? "mentioned" : "none",
    };
  });
  // A framework deep in a big monorepo (React ships a small MCP tool) is not enough on its own:
  // without an agent topic, the README must also talk about agents, MCP or LLMs.
  const aboutAgents = AGENT_WORDS.test(prose);
  return {
    isAgent: agentTopics.length > 0 || (frameworks.length > 0 && aboutAgents),
    frameworks,
    agentTopics,
    depsAvailable: input.purls !== null,
    readmeRead: input.readme !== null,
    securityPolicy: input.securityPolicy,
    policySource: input.securityPolicy ? (input.policySource ?? "repo") : null,
    safeguards,
    verified: false,
  };
}

export const SAFEGUARD_WORD = {
  none: msg("No evidence found"),
  mentioned: "Mentioned",
  implemented: "Implemented",
} as const;

/** Count of safeguards with any evidence, for the summary line. */
export function evidenceCount(a: AgentSec): { mentioned: number; implemented: number } {
  return {
    mentioned: a.safeguards.filter((s) => s.level === "mentioned").length,
    implemented: a.safeguards.filter((s) => s.level === "implemented").length,
  };
}

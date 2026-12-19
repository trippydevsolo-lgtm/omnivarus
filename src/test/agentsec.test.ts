import { describe, expect, it } from "vitest";

import { agentSecurity, evidenceCount, readmeProse } from "@/lib/agentsec";

const base = { purls: [], readme: "", topics: [], securityPolicy: false };
const level = (r: ReturnType<typeof agentSecurity>, id: string) =>
  r.safeguards.find((s) => s.id === id)?.level;

describe("AI and agent security", () => {
  it("does not apply to repos without an agent framework or topic", () => {
    const r = agentSecurity({
      ...base,
      purls: ["pkg:npm/react@18.2.0"],
      readme: "We sandbox things.",
    });
    expect(r.isAgent).toBe(false);
  });

  it("finds frameworks from dependency purls", () => {
    const r = agentSecurity({
      ...base,
      purls: ["pkg:npm/%40modelcontextprotocol/sdk@1.2.0", "pkg:pypi/langgraph@0.2.1"],
      readme: "An MCP server for your notes.",
    });
    expect(r.isAgent).toBe(true);
    expect(r.frameworks).toEqual(["MCP", "LangChain"]);
  });

  it("needs the README to be about agents when only a dependency matches", () => {
    const r = agentSecurity({
      ...base,
      purls: ["pkg:npm/%40modelcontextprotocol/sdk@1.2.0"],
      readme: "A JavaScript library for building user interfaces.",
    });
    expect(r.frameworks).toEqual(["MCP"]);
    expect(r.isAgent).toBe(false);
  });

  it("finds agent repos by topic", () => {
    const r = agentSecurity({ ...base, topics: ["MCP-Server", "typescript"] });
    expect(r.isAgent).toBe(true);
    expect(r.agentTopics).toEqual(["mcp-server"]);
  });

  it("ranks a dependency above a mention", () => {
    const r = agentSecurity({
      ...base,
      topics: ["ai-agents"],
      purls: ["pkg:pypi/e2b-code-interpreter@1.0.0"],
      readme: "Defends against prompt injection. Every tool call is written to an audit log.",
    });
    expect(level(r, "sandbox")).toBe("implemented");
    expect(level(r, "injection")).toBe("mentioned");
    expect(level(r, "audit")).toBe("mentioned");
    expect(level(r, "human")).toBe("none");
    expect(evidenceCount(r)).toEqual({ mentioned: 2, implemented: 1 });
    expect(r.verified).toBe(false);
  });

  it("ignores words inside code blocks, HTML and images", () => {
    const readme =
      'Intro\n```bash\nnpx sandbox --guardrails\n```\n<img alt="sandbox">![sandbox](x.png)';
    expect(readmeProse(readme)).not.toMatch(/sandbox/i);
    const r = agentSecurity({ ...base, topics: ["mcp"], readme });
    expect(level(r, "sandbox")).toBe("none");
    expect(level(r, "injection")).toBe("none");
  });

  it("says when no dependency list or README was available", () => {
    const r = agentSecurity({ purls: null, readme: null, topics: ["agent"], securityPolicy: true });
    expect(r.depsAvailable).toBe(false);
    expect(r.readmeRead).toBe(false);
    expect(r.securityPolicy).toBe(true);
  });
});

describe("owner-wide security policy", () => {
  it("counts a default policy in the owner's .github repo and says where it is (langchain-ai/langchain)", () => {
    const r = agentSecurity({ ...base, securityPolicy: true, policySource: "org" });
    expect(r.securityPolicy).toBe(true);
    expect(r.policySource).toBe("org");
  });
  it("names no source when there is no policy", () => {
    expect(agentSecurity(base).policySource).toBeNull();
    expect(agentSecurity({ ...base, securityPolicy: true }).policySource).toBe("repo");
  });
});

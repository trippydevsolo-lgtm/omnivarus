import { useQuery } from "@tanstack/react-query";
import { Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { evidenceCount, SAFEGUARD_WORD, type SafeguardView } from "@/lib/agentsec";
import { getAgentSecurity } from "@/lib/agentsec.functions";

import { useT } from "@/i18n";
const ICON = { implemented: Check, mentioned: Minus, none: X } as const;

function Row({ s }: { s: SafeguardView }) {
  const tr = useT();
  const Icon = ICON[s.level];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-background p-3">
      <Icon
        className={`mt-0.5 size-4 ${s.level === "implemented" ? "text-signal" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="label-mono text-foreground">{tr(s.label)}</span>
          <span className="label-mono text-muted-foreground">{tr(SAFEGUARD_WORD[s.level])}</span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{tr(s.what)}</span>
      </span>
    </li>
  );
}

/** Dossier panel: AI and agent security evidence, read live from GitHub, never stored or scored. */
export function AgentSecurityPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const full = `${owner}/${name}`;
  const { data, isPending, refetch } = useQuery({
    queryKey: ["agentsec", full.toLowerCase()],
    queryFn: () => getAgentSecurity({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  return (
    <Panel
      title={tr("AI and agent security")}
      info="agentSecurity"
      docs="agent-security"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's dependency list, README, topics and SECURITY.md. Mentioned means the words appear; Implemented means a known library is a dependency. Nothing is Verified: Omnivarus does not test agents or read source code. Never changes any Omnivarus score.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading dependencies and README…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : !data.result.isAgent ? (
        <div className="space-y-3">
          <StateBox>{tr("No AI agent framework or MCP SDK found.")}</StateBox>
          <p className="text-sm text-muted-foreground">
            {tr(
              "This panel applies to repos that build or run AI agents. Omnivarus looks for known agent frameworks in GitHub's dependency list (with a README about agents, MCP or LLMs) and for agent topics such as mcp-server",
            )}
            {data.result.depsAvailable
              ? ""
              : tr(". GitHub has no dependency list for this repo, so only topics were checked")}
            .
          </p>
        </div>
      ) : (
        <>
          <TileGrid className="grid-cols-2">
            <Tile
              label={tr("Built on")}
              value={data.result.frameworks[0] ?? "Agent topics"}
              hint={
                data.result.frameworks.length > 1
                  ? `+${data.result.frameworks.length - 1} more`
                  : data.result.frameworks.length === 0
                    ? data.result.agentTopics.slice(0, 3).join(", ")
                    : undefined
              }
            />
            <Tile
              label={tr("Safeguards with evidence")}
              value={`${(() => {
                const c = evidenceCount(data.result);
                return c.mentioned + c.implemented;
              })()} of 6`}
              hint={`${evidenceCount(data.result).implemented} implemented · 0 verified`}
            />
          </TileGrid>
          <p className="label-mono mt-3 text-muted-foreground">
            {tr("Security policy (SECURITY.md):")}{" "}
            {data.result.policySource === "org"
              ? tr("Present, as the owner-wide default in {owner}/.github", { owner })
              : data.result.securityPolicy
                ? tr("Present")
                : tr("Not found")}
          </p>
          {data.result.frameworks.length > 1 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {tr("Frameworks:")} {data.result.frameworks.join(", ")}
            </p>
          ) : null}
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.result.safeguards.map((s) => (
              <Row key={s.id} s={s} />
            ))}
          </ul>
          {!data.result.readmeRead ? (
            <p className="label-mono mt-3 text-warn">
              {tr("No README found, so Mentioned could not be checked.")}
            </p>
          ) : null}
          {data.result.safeguards.some((s) => s.level === "none") ? (
            <NoEvidenceNote>
              {tr(
                "No evidence found means Omnivarus didn't see it in the dependency list, README or topics. It is not a vulnerability finding: the safeguard may be built by hand or documented elsewhere. The count is evidence seen, not a risk score.",
              )}
            </NoEvidenceNote>
          ) : null}
        </>
      )}
    </Panel>
  );
}

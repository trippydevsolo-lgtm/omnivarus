// Code tab parts read live from the full file list: tests anywhere in the tree, size and
// dependencies, agent-ready files, and the package this repo publishes on a registry.
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { REGISTRY_LABEL } from "@/lib/code-facts";
import { getCodeFacts } from "@/lib/code-facts.functions";
import { getDependencySafety } from "@/lib/depsec.functions";
import { useNum, useT } from "@/i18n";

export function useCodeFacts(owner: string, name: string) {
  return useQuery({
    queryKey: ["codefacts", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getCodeFacts({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}

/** Copies a whole command block, so nothing has to be selected by hand on a phone. */
export function CopyCommand({ text, label }: { text: string; label: string }) {
  const tr = useT();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost min-h-11 gap-2"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast.error(tr("Couldn't copy. Select the text instead."));
        }
      }}
    >
      {done ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      {done ? tr("Copied") : label}
    </button>
  );
}

/** The Tests landmark, found anywhere in the tree (Go keeps tests beside the code as *_test.go). */
export function TestsChip({ owner, name, gh }: { owner: string; name: string; gh: string }) {
  const tr = useT();
  const num = useNum();
  const { data, isPending } = useCodeFacts(owner, name);
  const dashed = "label-mono border border-dashed border-border px-2 py-1 text-muted-foreground";
  if (isPending) return <li className={dashed}>{tr("Tests · checking…")}</li>;
  if (!data || data.status !== "ok") return <li className={dashed}>{tr("Tests · not read")}</li>;
  const t = data.tree.tests;
  if (t.files === 0)
    return (
      <li className={dashed}>
        {data.tree.truncated
          ? tr("Tests · none in the part GitHub listed")
          : tr("Tests · none found")}
      </li>
    );
  const href = t.where
    ? `${gh}/tree/HEAD/${t.where.split("/").map(encodeURIComponent).join("/")}`
    : gh;
  return (
    <li>
      <a href={href} target="_blank" rel="noreferrer" className="chip-signal">
        {t.files === 1
          ? tr("Tests · 1 file")
          : tr("Tests · {count} files", {
              count: `${num(t.files)}${data.tree.truncated ? "+" : ""}`,
            })}
      </a>
    </li>
  );
}

/** Install lines for the packages that link back to this repo, shown under Quick launch. */
export function RegistryInstall({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending } = useCodeFacts(owner, name);
  if (isPending || !data || data.status !== "ok") return null;
  if (data.packages.length === 0)
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        {tr(
          "No package on npm, crates.io or PyPI links back to this repo, so build it from source.",
        )}
      </p>
    );
  return (
    <div className="mt-5">
      <p className="label-mono text-muted-foreground">{tr("Or install the published package")}</p>
      <ul className="mt-2 grid gap-2">
        {data.packages.map((p) => (
          <li key={p.registry} className="well p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <a
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="label-mono inline-flex min-h-6 items-center gap-1 text-foreground underline underline-offset-4 hover:text-signal"
              >
                {tr(REGISTRY_LABEL[p.registry])} · <span className="normal-case">{p.name}</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
              {p.version ? (
                <span className="label-mono text-muted-foreground">v{p.version}</span>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <code className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">
                <span className="text-muted-foreground">$ </span>
                {p.install}
              </code>
              <CopyCommand text={p.install} label={tr("Copy")} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        {tr(
          "Shown only when the registry's page links back to this repo. A package can lag behind the code here.",
        )}
      </p>
    </div>
  );
}

/** How big the project is, where the code sits, and how many packages it pulls in. */
export function SizePanel({ owner, name, gh }: { owner: string; name: string; gh: string }) {
  const tr = useT();
  const num = useNum();
  const { data, isPending, refetch } = useCodeFacts(owner, name);
  const deps = useQuery({
    queryKey: ["depsec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getDependencySafety({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const listed = deps.data?.status === "ok" ? deps.data.listed : null;
  return (
    <Panel
      title={tr("Size & dependencies")}
      docs="dossier"
      docsLabel={tr("What's counted / what isn't")}
      note={tr(
        "Counted from GitHub's file list of the default branch; vendored folders such as node_modules and vendor are left out. Dependencies come from GitHub's dependency list.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading the file list…")}</StateBox>
      ) : !data || data.status !== "ok" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : (
        <>
          <TileGrid card className="grid-cols-2">
            <Tile
              label={tr("Files")}
              value={`${num(data.tree.files)}${data.tree.truncated ? "+" : ""}`}
              hint={data.tree.truncated ? tr("GitHub cut the list short: a minimum") : undefined}
            />
            <Tile
              label={tr("Dependencies listed")}
              pending={deps.isPending}
              value={deps.isPending ? null : listed === null ? "—" : num(listed)}
              hint={
                !deps.isPending && listed === null
                  ? tr("GitHub's list wasn't available")
                  : undefined
              }
            />
          </TileGrid>
          {data.tree.top.length > 0 ? (
            <>
              <p className="label-mono mt-5 text-muted-foreground">
                {tr("Biggest top-level folders")}
              </p>
              <ul className="mt-2 divide-y divide-border border-y border-border">
                {data.tree.top.map((t) => (
                  <li key={t.dir} className="flex items-baseline justify-between gap-4 py-2">
                    <a
                      href={`${gh}/tree/HEAD/${encodeURIComponent(t.dir)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 font-mono text-sm [overflow-wrap:anywhere] hover:text-signal"
                    >
                      {t.dir}/
                    </a>
                    <span className="label-mono shrink-0 text-muted-foreground">
                      {t.files === 1 ? tr("1 file") : tr("{count} files", { count: num(t.files) })}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </Panel>
  );
}

/** Files that tell coding agents and dev containers how to work in this repo. Facts, not a grade. */
export function AgentReadyPanel({ owner, name, gh }: { owner: string; name: string; gh: string }) {
  const tr = useT();
  const num = useNum();
  const { data, isPending, refetch } = useCodeFacts(owner, name);
  return (
    <Panel
      title={tr("Agent-ready files")}
      docs="dossier"
      docsLabel={tr("Which files count")}
      note={tr(
        "Instructions for coding agents (AGENTS.md, CLAUDE.md, Copilot or Cursor rules) and a dev container that sets up the tools. Their contents aren't read or judged.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading the file list…")}</StateBox>
      ) : !data || data.status !== "ok" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : data.tree.agent.length === 0 && data.tree.nestedAgents === 0 ? (
        <StateBox>
          {tr("None found. An agent or a new contributor starts from the README alone.")}
        </StateBox>
      ) : (
        <>
          <ul className="flex flex-wrap gap-1">
            {data.tree.agent.map((a) => (
              <li key={a.label}>
                <a
                  href={`${gh}/blob/HEAD/${a.path.split("/").map(encodeURIComponent).join("/")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="chip-signal"
                >
                  {tr(a.label)}
                </a>
              </li>
            ))}
          </ul>
          {data.tree.nestedAgents > 0 ? (
            <p
              className={`text-sm text-muted-foreground ${data.tree.agent.length > 0 ? "mt-3" : ""}`}
            >
              {data.tree.nestedAgents === 1
                ? tr("1 AGENTS.md in a subfolder.")
                : tr("{count} AGENTS.md files in subfolders.", {
                    count: num(data.tree.nestedAgents),
                  })}
            </p>
          ) : null}
        </>
      )}
    </Panel>
  );
}

import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { AdminGate } from "@/components/admin-gate";
import { FoldChevron } from "@/components/fold";
import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import {
  type Cluster,
  type ClusterRepo,
  findClusters,
  SIGNAL_LABELS,
  type SignalId,
} from "@/lib/lure-clusters";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/clusters")({
  head: () => ({
    meta: [{ title: "Omnivarus" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminClusters,
});

const WRAP = "mx-auto max-w-[100rem] px-4 py-10 sm:px-6";
/** Lure groups are young: only repos made in this many days are read. */
const LOOKBACK_DAYS = 120;
const PAGE = 1000;
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });

type Row = {
  id: number;
  full_name: string;
  owner: string;
  stars: number;
  momentum: number | null;
  repo_created_at: string;
  flagged: boolean;
  homepage: string | null;
  description: string | null;
  since: string | null;
  commits: string | null;
  readme: string | null;
};

async function readRecent(): Promise<ClusterRepo[]> {
  const from = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();
  const out: ClusterRepo[] = [];
  for (let start = 0; start < 10 * PAGE; start += PAGE) {
    const { data, error } = await supabase
      .from("repos")
      .select(
        "id, full_name, owner, stars, momentum, repo_created_at, flagged, homepage, description, since:details->owner->>since, commits:details->commits->>sampled, readme:details->>readme",
      )
      .gte("repo_created_at", from)
      .order("id")
      .range(start, start + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as unknown as Row[];
    for (const r of rows)
      out.push({
        id: r.id,
        fullName: r.full_name,
        owner: r.owner,
        stars: r.stars,
        momentum: r.momentum,
        createdAt: r.repo_created_at,
        flagged: r.flagged,
        homepage: r.homepage,
        description: r.description,
        readme: r.readme,
        ownerSince: r.since,
        commits: r.commits == null ? null : Number(r.commits),
      });
    if (rows.length < PAGE) break;
  }
  return out;
}

// Reads only. Nothing on this page flags, hides or scores a repo: an admin decides, and hides go through a reviewed change.
function AdminClusters() {
  return (
    <AdminGate>
      <div className={WRAP}>
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <Link to="/admin/reports">Repo reports</Link>
              <span>Look-alike groups</span>
            </Breadcrumbs>
          }
          label="Admin"
          title="Look-alike groups"
          intro={`Repos made in the last ${LOOKBACK_DAYS} days that look like one operation spread across many accounts. Two repos link when they share at least 3 signals, such as being made within 2 days with near-identical stars, coming from brand-new accounts and following the same README template. A group is a reason to look closer, not proof. Nothing here flags or hides a repo.`}
        />
        <Groups />
      </div>
    </AdminGate>
  );
}

function Groups() {
  const repos = useQuery({
    queryKey: ["admin", "cluster-repos"],
    queryFn: readRecent,
    staleTime: 300_000,
  });
  const clusters = useMemo(() => (repos.data ? findClusters(repos.data) : []), [repos.data]);
  const [showHidden, setShowHidden] = useState(false);
  const shown = showHidden ? clusters : clusters.filter((c) => c.listed.length > 0);
  const tab = (active: boolean) =>
    cn(
      "label-mono inline-flex min-h-11 items-center px-3 md:min-h-9",
      active ? "bg-signal text-primary-foreground" : "text-muted-foreground hover:text-signal",
    );

  return (
    <>
      <div
        className="mt-8 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Which groups to show"
      >
        <button
          type="button"
          aria-pressed={!showHidden}
          onClick={() => setShowHidden(false)}
          className={tab(!showHidden)}
        >
          With listed repos ({clusters.filter((c) => c.listed.length > 0).length})
        </button>
        <button
          type="button"
          aria-pressed={showHidden}
          onClick={() => setShowHidden(true)}
          className={tab(showHidden)}
        >
          All groups ({clusters.length})
        </button>
        <DocsLink to="malware-guard" className="ml-2">
          What the guard checks
        </DocsLink>
      </div>
      <Panel
        className="mt-6"
        title="Groups"
        note={
          repos.data
            ? `${repos.data.length.toLocaleString("en")} repos read. Listed repos come first; already-hidden members show why a group was caught before.`
            : undefined
        }
      >
        {repos.isPending ? (
          <StateBox kind="loading">Reading recent repos</StateBox>
        ) : repos.isError ? (
          <StateBox kind="error" onRetry={() => void repos.refetch()}>
            Couldn't read the repos.
          </StateBox>
        ) : shown.length === 0 ? (
          <StateBox>
            {showHidden ? "No look-alike groups found." : "No group has a listed repo right now."}
          </StateBox>
        ) : (
          <ol className="space-y-6">
            {shown.map((c) => (
              <GroupCard key={c.members[0]?.id ?? 0} c={c} />
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}

function GroupCard({ c }: { c: Cluster }) {
  const [copied, setCopied] = useState(false);
  const signals = (Object.entries(c.signals) as [SignalId, number][]).sort((a, b) => b[1] - a[1]);
  const made = c.members.map((m) => m.createdAt).sort();
  const stars = c.members.map((m) => m.stars);
  const copy = async () => {
    await navigator.clipboard.writeText(c.listed.map((m) => `${m.id}\t${m.fullName}`).join("\n"));
    setCopied(true);
  };
  return (
    <li className="panel p-4">
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-display text-lg">
          {c.members.length} repos · {c.listed.length} listed · {c.flagged} hidden
        </span>
        <span className="label-mono text-muted-foreground">
          Made {day(made[0] ?? "")} to {day(made.at(-1) ?? "")} ·{" "}
          {Math.min(...stars).toLocaleString("en")} to {Math.max(...stars).toLocaleString("en")}{" "}
          stars
        </span>
      </p>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Signals the group shares">
        {signals.map(([id]) => (
          <li key={id} className="tag border-warn text-warn">
            {SIGNAL_LABELS[id]}
          </li>
        ))}
      </ul>
      {c.listed.length > 0 ? (
        <>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {c.listed.map((m) => (
              <Member key={m.id} m={m} />
            ))}
          </ul>
          <button type="button" onClick={() => void copy()} className="btn-line btn-sm mt-3">
            {copied ? "Copied ids and names" : "Copy listed ids and names"}
          </button>
        </>
      ) : null}
      {c.flagged > 0 ? (
        <details className="group mt-3">
          <summary className="label-mono flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-muted-foreground [&::-webkit-details-marker]:hidden">
            {c.flagged} already hidden
            <FoldChevron />
          </summary>
          <ul className="mt-2 divide-y divide-border border-y border-border">
            {c.members
              .filter((m) => m.flagged)
              .map((m) => (
                <Member key={m.id} m={m} />
              ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

function Member({ m }: { m: ClusterRepo }) {
  const [owner = "", name = ""] = m.fullName.split("/");
  return (
    <li className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4">
      <div className="min-w-0">
        <Link
          to="/repo/$owner/$name"
          params={{ owner, name }}
          className="break-all font-mono text-sm text-signal underline underline-offset-4"
        >
          {m.fullName}
        </Link>
        {m.readme || m.description ? (
          <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">
            {(m.readme ?? m.description ?? "").split(/\r?\n/)[0]}
          </p>
        ) : null}
      </div>
      <p className="label-mono text-muted-foreground sm:text-right">
        ★ {m.stars.toLocaleString("en")} · momentum {Math.round(m.momentum ?? 0)} ·{" "}
        {m.commits ?? "?"} commits
        <br />
        made {day(m.createdAt)}
        {m.ownerSince ? ` · account ${day(m.ownerSince)}` : ""}
      </p>
    </li>
  );
}

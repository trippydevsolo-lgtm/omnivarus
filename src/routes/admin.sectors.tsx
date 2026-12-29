import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { AdminGate } from "@/components/admin-gate";
import { FoldChevron } from "@/components/fold";
import { Breadcrumbs, PageHeader, Panel, StateBox } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { SECTOR_NAMES } from "@/lib/sectors";
import {
  previewStaged,
  SECTOR_CEILING,
  slotsLeft,
  STAGED_SECTORS,
  type StagedPreview,
  type StageRepo,
} from "@/lib/staged-sectors";

export const Route = createFileRoute("/admin/sectors")({
  head: () => ({
    meta: [{ title: "Omnivarus" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminSectors,
});

const WRAP = "mx-auto max-w-[100rem] px-4 py-10 sm:px-6";
const PAGE = 1000;
const SAMPLE = 8;

type Row = {
  id: number;
  full_name: string;
  stars: number;
  sector: string | null;
  language: string | null;
  topics: string[] | null;
};

async function readListed(): Promise<StageRepo[]> {
  const out: StageRepo[] = [];
  for (let start = 0; start < 20 * PAGE; start += PAGE) {
    const { data, error } = await supabase
      .from("repos")
      .select("id, full_name, stars, sector, language, topics")
      .eq("flagged", false)
      .order("id")
      .range(start, start + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as unknown as Row[];
    for (const r of rows)
      out.push({
        id: r.id,
        fullName: r.full_name,
        stars: r.stars,
        sector: r.sector,
        language: r.language,
        topics: r.topics ?? [],
      });
    if (rows.length < PAGE) break;
  }
  return out;
}

// Reads only. Nothing on this page sorts, moves, sweeps or scores a repo.
function AdminSectors() {
  const { left, over } = slotsLeft(SECTOR_NAMES.length);
  return (
    <AdminGate>
      <div className={WRAP}>
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <Link to="/admin/reports">Repo reports</Link>
              <span>Staged sectors</span>
            </Breadcrumbs>
          }
          label="Admin"
          title="Staged sectors"
          intro={`Candidates for the sectors after the ${SECTOR_NAMES.length} live ones, with how many listed repos each would catch today by GitHub topic or language. Nothing here moves a repo, starts a sweep or changes a score: a staged sector only goes live when it is added to the radar and its repos are moved in a reviewed change. One repo can match several candidates.`}
        />
        <dl className="mt-8 grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
          {[
            ["Live sectors", SECTOR_NAMES.length],
            ["Ceiling", SECTOR_CEILING],
            ["Slots left", left],
            ["Staged", STAGED_SECTORS.length],
          ].map(([k, v]) => (
            <div key={k} className="bg-card p-4">
              <dt className="label-mono text-muted-foreground">{k}</dt>
              <dd className="display-sm mt-1 tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {over > 0 ? (
          <p className="mt-3 text-sm text-warn">
            {over} staged {over === 1 ? "sector has" : "sectors have"} to be dropped or merged
            before all of them could go live.
          </p>
        ) : null}
        <Candidates />
      </div>
    </AdminGate>
  );
}

function Candidates() {
  const repos = useQuery({
    queryKey: ["admin", "staged-sector-repos"],
    queryFn: readListed,
    staleTime: 300_000,
  });
  const previews = useMemo(
    () =>
      repos.data ? previewStaged(repos.data).sort((a, b) => b.repos.length - a.repos.length) : [],
    [repos.data],
  );
  return (
    <Panel
      className="mt-6"
      title="Candidates"
      note={
        repos.data
          ? `${repos.data.length.toLocaleString("en")} listed repos read. Most matches first.`
          : undefined
      }
    >
      {repos.isPending ? (
        <StateBox kind="loading">Reading listed repos</StateBox>
      ) : repos.isError ? (
        <StateBox kind="error" onRetry={() => void repos.refetch()}>
          Couldn't read the repos.
        </StateBox>
      ) : (
        <ol className="space-y-4">
          {previews.map((p) => (
            <Candidate key={p.sector.name} p={p} />
          ))}
        </ol>
      )}
    </Panel>
  );
}

function Candidate({ p }: { p: StagedPreview }) {
  const rules = [
    ...p.sector.topics.map((t) => `topic:${t}`),
    ...(p.sector.languages ?? []).map((l) => `language:${l}`),
  ];
  return (
    <li className="panel p-4">
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="display-sm">{p.sector.name}</span>
        <span className="label-mono text-muted-foreground tabular-nums">
          {p.repos.length.toLocaleString("en")} repos · {p.big.toLocaleString("en")} with 1,000+
          stars · {p.unsorted} unsorted
        </span>
      </p>
      {p.sector.caution ? <p className="mt-2 text-sm text-warn">{p.sector.caution}</p> : null}
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Rules">
        {rules.map((r) => (
          <li key={r} className="tag break-all">
            {r}
          </li>
        ))}
      </ul>
      {p.repos.length > 0 ? (
        <>
          <p className="mt-3 break-words text-sm text-muted-foreground">
            <span className="label-mono">Now in </span>
            {p.from
              .slice(0, 5)
              .map((f) => `${f.sector} ${f.count}`)
              .join(", ")}
            {p.overlaps.length > 0 ? (
              <>
                <br />
                <span className="label-mono">Shares repos with </span>
                {p.overlaps
                  .slice(0, 4)
                  .map((o) => `${o.name} ${o.count}`)
                  .join(", ")}
              </>
            ) : null}
          </p>
          <details className="group mt-3">
            <summary className="label-mono flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-muted-foreground [&::-webkit-details-marker]:hidden">
              Top {Math.min(SAMPLE, p.repos.length)} by stars
              <FoldChevron />
            </summary>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {p.repos.slice(0, SAMPLE).map((r) => {
                const [owner = "", name = ""] = r.fullName.split("/");
                return (
                  <li
                    key={r.id}
                    className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4"
                  >
                    <Link
                      to="/repo/$owner/$name"
                      params={{ owner, name }}
                      className="break-all font-mono text-sm text-signal underline underline-offset-4"
                    >
                      {r.fullName}
                    </Link>
                    <span className="label-mono text-muted-foreground tabular-nums sm:text-right">
                      ★ {r.stars.toLocaleString("en")} · now {r.sector ?? "Uncatalogued"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No listed repo matches yet.</p>
      )}
    </li>
  );
}

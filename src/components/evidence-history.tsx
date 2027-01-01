// Evidence history on the dossier: what outside evidence this repo had on each day it was
// checked, from the add-only evidence_daily table. Display only: the history feeds no score.
import { useQuery } from "@tanstack/react-query";

import { Panel, StateBox } from "@/components/kit";
import { getEvidenceHistory } from "@/lib/evidence.functions";

import { useNum, useT } from "@/i18n";

export function EvidenceHistory({ repoId }: { repoId: number }) {
  const tr = useT();
  const num = useNum();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["evidence-history", repoId],
    queryFn: () => getEvidenceHistory({ data: { repoId } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  return (
    <Panel
      title={tr("Evidence history")}
      note={tr(
        "One row for each day this repo was checked for Hacker News posts and notable stargazers. Rows are only ever added, never changed. Kept since 1 Jan 2027: a repo's first row is the last check before then, dated when it ran.",
      )}
      docs="early-signal"
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Loading the evidence history…")}</StateBox>
      ) : isError ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("The evidence history could not load.")}
        </StateBox>
      ) : data.length === 0 ? (
        <StateBox>{tr("This repo hasn't been checked for outside evidence yet.")}</StateBox>
      ) : (
        <ol className="card block divide-y divide-border">
          {data.map((d) => (
            <li
              key={d.day}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-3 px-4 py-2.5 text-sm"
            >
              <span className="label-mono text-muted-foreground">{d.day}</span>
              <span className="min-w-0 break-words">
                {d.hn_points > 0
                  ? tr("{points} HN points", { points: num(d.hn_points) })
                  : tr("No HN post")}
                {" · "}
                {d.notable_count === 1
                  ? tr("1 notable stargazer")
                  : tr("{count} notable stargazers", { count: num(d.notable_count) })}
                {d.hn_id && d.hn_title ? (
                  <>
                    {" · "}
                    <a
                      href={`https://news.ycombinator.com/item?id=${encodeURIComponent(d.hn_id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground underline underline-offset-4 hover:text-signal"
                    >
                      {d.hn_title}
                    </a>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

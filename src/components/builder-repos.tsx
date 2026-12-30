// A builder's tracked repos as one list. Repos created on GitHub in the last 90 days carry a New repo
// tag instead of being listed a second time, and a filter shows only them when there are older ones too.
import { useState } from "react";

import { RepoLine } from "@/components/repo-bits";
import type { RepoLike } from "@/lib/radar.queries";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

export const NEW_REPO_DAYS = 90;

export function isNewRepo(createdAt: string | null | undefined, now = Date.now()): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  return Number.isFinite(t) && t >= now - NEW_REPO_DAYS * 86_400_000;
}

type Repo = RepoLike & { id: number; repo_created_at: string };

export function BuilderRepoList({ repos, now }: { repos: Repo[]; now?: number }) {
  const tr = useT();
  const [onlyNew, setOnlyNew] = useState(false);
  const fresh = new Set(repos.filter((r) => isNewRepo(r.repo_created_at, now)).map((r) => r.id));
  const filter = fresh.size > 0 && fresh.size < repos.length;
  const shown = filter && onlyNew ? repos.filter((r) => fresh.has(r.id)) : repos;
  const views = [
    [false, tr("All · {n}", { n: repos.length })],
    [true, tr("New in the last 90 days · {n}", { n: fresh.size })],
  ] as const;
  return (
    <>
      {filter ? (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={tr("Show")}>
          {views.map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={onlyNew === v}
              onClick={() => setOnlyNew(v)}
              className={cn(
                "label-mono inline-flex min-h-11 items-center px-3 transition-colors md:min-h-9",
                onlyNew === v
                  ? "bg-signal text-background"
                  : "bg-foreground/[0.05] text-muted-foreground hover:bg-signal/10 hover:text-signal",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="panel mt-4">
        {shown.map((r, i) => (
          <RepoLine
            key={r.id}
            repo={r}
            rank={i + 1}
            tag={
              fresh.has(r.id) ? (
                <span
                  className="tag shrink-0 border-border text-muted-foreground"
                  title={tr("Created on GitHub {date}", { date: r.repo_created_at.slice(0, 10) })}
                >
                  {tr("New repo")}
                </span>
              ) : null
            }
          />
        ))}
      </div>
    </>
  );
}

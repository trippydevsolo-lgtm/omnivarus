// Builder profile: who commits to the builder's own tracked repos. Display only.
import { Link } from "@tanstack/react-router";

import { Panel } from "@/components/kit";
import type { BuilderCommitters as Committers } from "@/lib/builder-committers";

import { useNum, useT } from "@/i18n";

export function BuilderCommitters({ committers }: { committers: Committers | null }) {
  const tr = useT();
  const num = useNum();
  if (!committers) return null;
  const figures = [
    { label: tr("People committing"), value: num(committers.people) },
    { label: tr("Commits read"), value: num(committers.commits) },
    {
      label: tr("By the owner"),
      value: committers.ownerShare === null ? "—" : `${Math.round(committers.ownerShare * 100)}%`,
    },
  ];
  return (
    <Panel
      level={2}
      id="committers"
      title={tr("Who commits to their repos")}
      note={tr(
        "From the commits Omnivarus read on this builder's tracked repos: up to the latest 100 per repo from the last 90 days. A dash for the owner means they don't commit under this account, as with most organizations.",
      )}
      className="mt-12"
    >
      <div className="card mt-4" data-testid="builder-committers">
        <dl className="card-stats p-4">
          {figures.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="num-display mt-1 text-xl tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
        <ul className="divide-y divide-border border-t border-border text-sm">
          {committers.top.map((c) => (
            <li key={c.login} className="flex min-w-0 items-baseline gap-3 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                <Link
                  to="/author/$login"
                  params={{ login: c.login }}
                  className="inline-flex min-h-11 min-w-0 items-center break-all font-mono underline underline-offset-4 hover:text-signal md:min-h-0"
                >
                  {c.login}
                </Link>
                {c.isOwner ? (
                  <span className="text-xs text-muted-foreground">{tr("Owner")}</span>
                ) : null}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {c.commits === 1 ? tr("1 commit") : tr("{count} commits", { count: c.commits })}
                {c.repos > 1 ? ` · ${tr("{n} repos", { n: num(c.repos) })}` : ""}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {committers.people > committers.top.length || committers.tools > 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {[
            committers.people > committers.top.length
              ? tr("{n} more people not listed.", {
                  n: num(committers.people - committers.top.length),
                })
              : null,
            committers.tools > 0
              ? tr("Bots and AI co-author tags left out: {n}", { n: num(committers.tools) })
              : null,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      ) : null}
    </Panel>
  );
}

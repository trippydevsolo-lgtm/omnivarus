// Builder profile: licences declared on the tracked repos, grouped by tier. Display only.
import { Link } from "@tanstack/react-router";

import { Panel } from "@/components/kit";
import type { BuilderLicences as Licences } from "@/lib/builder-licences";

import { useNum, useT } from "@/i18n";

/** Repos named under each tier before the rest fold into a count. */
const LICENCE_REPOS_MAX = 6;

export function BuilderLicences({ licences }: { licences: Licences | null }) {
  const tr = useT();
  const num = useNum();
  if (!licences) return null;
  return (
    <Panel
      level={2}
      id="licences"
      title={tr("Licenses")}
      note={tr(
        "The license GitHub reports for each tracked repo, grouped by tier. Custom means GitHub found a license file it can't match to a standard license; a repo's dossier reads that file. Not legal advice.",
      )}
      className="mt-12"
    >
      <ul className="panel divide-y divide-border text-sm" data-testid="builder-licences">
        {licences.groups.map((g) => {
          const shown = g.repos.slice(0, LICENCE_REPOS_MAX);
          const more = g.repos.length - shown.length;
          return (
            <li key={g.tier} className="min-w-0 px-4 py-3">
              <div className="flex min-w-0 items-baseline gap-3">
                <span className="min-w-0 flex-1 font-medium">{tr(g.tier)}</span>
                <span className="tabular-nums">
                  {tr("{n} of {total}", { n: num(g.count), total: num(licences.repos) })}
                </span>
              </div>
              {g.ids.length > 0 ? (
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {g.ids.map((i) => (i.count > 1 ? `${i.id} ×${i.count}` : i.id)).join(" · ")}
                </p>
              ) : null}
              <p className="mt-1.5 flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs">
                {shown.map((full) => {
                  const [owner = "", name = ""] = full.split("/");
                  return (
                    <Link
                      key={full}
                      to="/repo/$owner/$name"
                      params={{ owner, name }}
                      className="inline-flex min-h-6 min-w-0 items-center break-all font-mono underline underline-offset-4 hover:text-signal"
                    >
                      {name}
                    </Link>
                  );
                })}
                {more > 0 ? (
                  <span className="text-muted-foreground">{tr("+{n} more", { n: num(more) })}</span>
                ) : null}
              </p>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

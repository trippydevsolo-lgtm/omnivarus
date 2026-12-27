// "Is it safe?" under the home live dossier. Uses only fields already on the radar row.
import { Link } from "@tanstack/react-router";

import { DocsLink, StateBox } from "@/components/kit";
import { landingSafeChecks, safeStateLabel, type SafeRepo } from "@/lib/landing-safe";

import { useT } from "@/i18n";

export function SafeChecklist({
  repo,
  now = Date.now(),
}: {
  repo:
    | (SafeRepo & {
        owner: string;
        name: string;
      })
    | null;
  now?: number;
}) {
  const tr = useT();
  if (!repo) {
    return (
      <div className="mt-6 min-w-0">
        <h3 className="font-display text-2xl font-black uppercase leading-none sm:text-3xl">
          {tr("Is it safe?")}
        </h3>
        <StateBox kind="warming" className="mt-3 p-3">
          {tr("A third repo appears here once three repos are on the radar.")}
        </StateBox>
      </div>
    );
  }
  const checks = landingSafeChecks(repo, now);
  return (
    <div className="mt-6 min-w-0">
      <h3 className="font-display text-2xl font-black uppercase leading-none sm:text-3xl">
        {tr("Is it safe?")}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {tr("We can't promise. Here's what we checked, and what we didn't.")}
      </p>
      <p className="mt-2 font-mono text-sm">
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className="hover:text-signal"
        >
          {repo.owner}/{repo.name}
        </Link>
      </p>
      <ul className="mt-3 divide-y divide-border border border-border">
        {checks.map((c) => (
          <li
            key={c.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 bg-background px-3 py-2 text-sm"
          >
            <span>{tr(c.label)}</span>
            <span className="label-mono text-foreground">{tr(safeStateLabel(c.state))}</span>
            <span className="col-span-2 text-xs text-muted-foreground">
              {c.days ? tr(c.note, { days: c.days }) : tr(c.note)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        {tr(
          "What we don't check: no code execution, no smart-contract audits, no runtime behaviour.",
        )}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <DocsLink to="malware-guard">{tr("Malware guard")}</DocsLink>
        <DocsLink to="limitations">{tr("Known limits")}</DocsLink>
        <DocsLink to="star-check">{tr("Star check")}</DocsLink>
      </p>
    </div>
  );
}

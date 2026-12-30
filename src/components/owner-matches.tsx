import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { Count } from "@/components/count";
import { loginProblem, ownerQuery } from "@/lib/owner-search";
import { ownerSearchQuery } from "@/lib/radar.queries";
import { useT } from "@/i18n";

/** Builders whose login matches the search text, each linking to their profile. Hidden when none. */
export function OwnerMatches({ q, sayNone = false }: { q: string; sayNone?: boolean }) {
  const tr = useT();
  const owner = ownerQuery(q);
  const { data, isFetching } = useQuery({ ...ownerSearchQuery(owner), enabled: !!owner });
  const rows = owner ? (data ?? []) : [];
  if (rows.length === 0) {
    if (!sayNone || !q.trim()) return null;
    const problem = owner ? null : loginProblem(q);
    return (
      <p
        className="mt-3 text-sm text-muted-foreground [overflow-wrap:anywhere]"
        role="status"
        data-testid="owner-matches"
      >
        {problem === "chars"
          ? tr("GitHub logins use only letters, numbers and hyphens.")
          : problem === "long"
            ? tr("GitHub logins are at most 39 characters.")
            : !owner
              ? tr("Type at least 2 letters of a GitHub login.")
              : isFetching
                ? tr("Scanning…")
                : tr("No tracked builder matches “{q}”.", { q: owner })}
      </p>
    );
  }
  return (
    <section aria-label={tr("Matching builders")} className="mt-4" data-testid="owner-matches">
      <h2 className="label-mono text-muted-foreground">{tr("Matching builders")}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {rows.map((m) => (
          <li key={m.login} className="min-w-0">
            <Link
              to="/author/$login"
              params={{ login: m.login }}
              className="panel flex min-h-11 min-w-0 items-center gap-3 px-3 py-2 hover:border-signal focus-visible:border-signal"
            >
              <span className="min-w-0 truncate font-mono text-sm">@{m.login}</span>
              <span className="label-mono shrink-0 text-muted-foreground">
                {m.repos === 1 ? tr("1 repo") : tr("{n} repos", { n: m.repos })} · ★{" "}
                <Count n={m.stars} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

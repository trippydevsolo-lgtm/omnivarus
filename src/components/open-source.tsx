import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, GitFork, Github, Star } from "lucide-react";

import { formatCompact } from "@/lib/signals";
import { stagger } from "@/lib/landing-fx";
import {
  cleanContributors,
  cleanRepoStats,
  HELP_WAYS,
  REPO_NAME,
  REPO_OWNER,
  REPO_URL,
} from "@/lib/open-source";

import { useT } from "@/i18n";
const API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;
const HOUR = 3_600_000;

async function gh(path: string) {
  const res = await fetch(`${API}${path}`, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json() as Promise<unknown>;
}

/** The repo, its contributors and ways to help. Read live from GitHub by the visitor's browser. */
export function OpenSource() {
  const tr = useT();
  const stats = useQuery({
    queryKey: ["github", "self", "stats"],
    queryFn: async () => cleanRepoStats(await gh("")),
    staleTime: HOUR,
    retry: false,
  });
  const people = useQuery({
    queryKey: ["github", "self", "contributors"],
    queryFn: async () => cleanContributors(await gh("/contributors?per_page=50")),
    staleTime: HOUR,
    retry: false,
  });

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="min-w-0">
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="fx-spot group block border border-border bg-background p-6 transition-colors hover:border-signal sm:p-8"
        >
          <div className="flex items-center gap-3">
            <Github className="size-7 text-signal" aria-hidden="true" />
            <p className="min-w-0 truncate font-mono text-sm">
              {REPO_OWNER}/<span className="font-bold text-foreground">{REPO_NAME}</span>
            </p>
          </div>
          <p className="mt-4 text-muted-foreground">
            {tr(
              "Every rule, score and threshold you see on Omnivarus is in this repository, with its tests. AGPL-3.0, so anyone can read it, run it and check our work.",
            )}
          </p>
          <dl className="mt-6 grid grid-cols-3 border-l border-border">
            {(
              [
                ["Stars", <Star key="s" className="size-3.5" />, stats.data?.stars],
                ["Forks", <GitFork key="f" className="size-3.5" />, stats.data?.forks],
                ["Open issues", null, stats.data?.issues],
              ] as const
            ).map(([label, icon, value]) => (
              <div key={label} className="border-r border-border px-3 first:pl-4">
                <dt className="label-mono flex items-center gap-1.5 text-muted-foreground">
                  {icon}
                  {label}
                </dt>
                <dd className="num mt-1 text-2xl font-bold">
                  {value === undefined ? "–" : formatCompact(value)}
                </dd>
              </div>
            ))}
          </dl>
          <span className="label-mono mt-6 inline-flex items-center gap-2 text-signal">
            {tr("Star or fork on GitHub")} <ArrowUpRight className="size-3.5" />
          </span>
        </a>

        <div className="mt-8">
          <p className="label-mono text-muted-foreground">{tr("Contributors")}</p>
          {people.isPending ? (
            <ul className="mt-3 flex flex-wrap gap-2" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="size-10 animate-pulse bg-surface" />
              ))}
            </ul>
          ) : people.data && people.data.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {people.data.map((p, i) => (
                <li key={p.login} style={stagger(i)}>
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    title={`${p.login} · ${p.commits} commit${p.commits === 1 ? "" : "s"}`}
                    className="block border border-border transition-colors hover:border-signal focus-visible:border-signal"
                  >
                    <img
                      src={`${p.avatar}&s=80`}
                      alt={p.login}
                      width={40}
                      height={40}
                      loading="lazy"
                      className="size-10"
                    />
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}
                  target="_blank"
                  rel="noreferrer"
                  className="label-mono flex size-10 items-center justify-center border border-dashed border-signal text-signal hover:bg-signal hover:text-primary-foreground"
                  aria-label={tr("Become a contributor")}
                >
                  {tr("+you")}
                </a>
              </li>
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              {tr("The contributor list couldn't load from GitHub right now.")}{" "}
              <a
                href={`${REPO_URL}/graphs/contributors`}
                target="_blank"
                rel="noreferrer"
                className="text-signal underline underline-offset-4"
              >
                {tr("See it on GitHub")}
              </a>
              .
            </p>
          )}
        </div>
      </div>

      <ol className="grid grid-cols-1 border-l border-t border-border sm:grid-cols-2">
        {HELP_WAYS.map((w, i) => {
          const inner = (
            <>
              <p className="font-display text-3xl font-black text-outline">
                {String(i + 1).padStart(2, "0")}
              </p>
              <h3 className="mt-3 flex items-center gap-2 font-display text-lg font-bold">
                {w.title}
                <ArrowUpRight className="size-4 text-signal" aria-hidden="true" />
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{tr(w.text)}</p>
            </>
          );
          const cls =
            "fx-spot block h-full border-b border-r border-border bg-background p-6 transition-colors hover:bg-surface";
          return (
            <li key={w.title} style={stagger(i)}>
              {w.href === "/roadmap" ? (
                <Link to="/roadmap" className={cls}>
                  {inner}
                </Link>
              ) : (
                <a href={w.href} target="_blank" rel="noreferrer" className={cls}>
                  {inner}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

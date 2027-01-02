import { useQuery } from "@tanstack/react-query";
import { Count } from "@/components/count";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, GitFork, Star } from "lucide-react";
import { GitHubMark } from "@/components/github-mark";

import { stagger } from "@/lib/landing-fx";
import { getOpenSource } from "@/lib/open-source.functions";
import { HELP_WAYS, REPO_NAME, REPO_OWNER, REPO_URL } from "@/lib/open-source";

/** Stars and forks show once they reach this many. */
const SHOW_FROM = 10;

import { useT } from "@/i18n";
const TEN_MIN = 600_000;

/** The repo, its contributors and ways to help. Read by our server from GitHub and shared by every visitor. */
export function OpenSource() {
  const tr = useT();
  const load = useServerFn(getOpenSource);
  const q = useQuery({
    queryKey: ["github", "self"],
    queryFn: () => load(),
    staleTime: TEN_MIN,
    retry: 1,
  });
  const stats = { data: q.data?.stats ?? undefined };
  const people = { isPending: q.isPending, data: q.data?.contributors };

  return (
    <div className="flex flex-col gap-10">
      <div className="mx-auto w-full min-w-0 max-w-3xl">
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="card card-wide row-tap fx-spot group"
        >
          <div className="p-6 pb-5 sm:p-8 sm:pb-6">
            <div className="flex items-center gap-3">
              <GitHubMark className="size-7 text-signal" />
              <p className="min-w-0 truncate font-mono text-sm">
                {REPO_OWNER}/<span className="font-bold text-foreground">{REPO_NAME}</span>
              </p>
            </div>
            <p className="mt-4 text-muted-foreground">
              {tr(
                "Every rule, score and threshold you see on Omnivarus is in this repository, with its tests. AGPL-3.0, so anyone can read it, run it and check our work.",
              )}
            </p>
            <dl className="card-stats mt-6">
              {(
                [
                  ["Stars", <Star key="s" className="size-3.5" />, stats.data?.stars],
                  ["Forks", <GitFork key="f" className="size-3.5" />, stats.data?.forks],
                  ["Open issues", null, stats.data?.issues],
                ] as const
              )
                // Stars and forks stay hidden until they are real numbers: "Stars 1, Forks 0" on
                // the landing read as a dead project (1 Jan 2027 landing review).
                .filter(([label, , value]) => label === "Open issues" || (value ?? 0) >= SHOW_FROM)
                .map(([label, icon, value]) => (
                  <div key={label} className="py-1">
                    <dt className="label-mono flex items-center gap-1.5 text-muted-foreground">
                      {icon}
                      {label}
                    </dt>
                    <dd className="num-display mt-1 text-2xl font-bold">
                      {value === undefined ? "–" : <Count n={value} />}
                    </dd>
                  </div>
                ))}
            </dl>
            {q.data?.statsFrom === "reading" ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {tr("GitHub didn't answer, so these are from our last hourly reading.")}
              </p>
            ) : null}
          </div>
          <span className="card-foot justify-end px-6 py-3 sm:px-8">
            <span className="btn-cut">
              {tr("Star or fork on GitHub")}{" "}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </span>
          </span>
        </a>

        <div className="mt-8">
          <p className="label-mono text-muted-foreground">{tr("Contributors")}</p>
          {people.isPending ? (
            <ul className="mt-3 flex flex-wrap gap-2" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="skel size-10" />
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
                    title={`${p.login} · ${tr(p.commits === 1 ? "{n} commit" : "{n} commits", { n: p.commits })}`}
                    className="panel row-tap block"
                  >
                    <img
                      src={`${p.avatar}&s=80`}
                      alt={p.login}
                      width={40}
                      height={40}
                      loading="lazy"
                      className="avatar size-10"
                    />
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}
                  target="_blank"
                  rel="noreferrer"
                  className="avatar label-mono flex size-10 items-center justify-center text-signal hover:bg-signal hover:text-primary-foreground"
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

      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {HELP_WAYS.map((w, i) => {
          const inner = (
            <>
              <p className="font-display text-3xl font-black text-outline max-sm:row-span-2 max-sm:text-xl">
                {String(i + 1).padStart(2, "0")}
              </p>
              <h3 className="display-sm mt-3 flex items-center gap-2 max-sm:mt-0">
                {w.title}
                <ArrowUpRight className="size-4 text-signal" aria-hidden="true" />
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground max-sm:mt-0.5">{tr(w.text)}</p>
            </>
          );
          // Phones get short rows (number beside the title), not six tall cards.
          const cls =
            "card row-tap fx-spot h-full p-6 max-sm:grid max-sm:grid-cols-[2.25rem_minmax(0,1fr)] max-sm:gap-x-3 max-sm:px-4 max-sm:py-3";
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

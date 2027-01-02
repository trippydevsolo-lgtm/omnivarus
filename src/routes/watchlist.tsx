import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { previewText } from "@/lib/feeds";
import { useEffect } from "react";
import { toast } from "sonner";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";

import { FollowButton } from "@/components/follow-button";
import { Breadcrumbs, PageHeader, StateBox } from "@/components/kit";
import { RepoCard, SectionLabel, WatchButton } from "@/components/repo-bits";
import { useFollows } from "@/hooks/use-follows";
import { WatchlistChanges } from "@/components/watchlist-changes";
import { WatchlistTransfer } from "@/components/watchlist-transfer";
import { useWatchlist } from "@/hooks/use-watchlist";
import { cn } from "@/lib/utils";
import { namesQuery } from "@/lib/radar.queries";

import { useT } from "@/i18n";
export const Route = createFileRoute("/watchlist")({
  head: () => ({
    meta: [
      { title: "Watchlist — Omnivarus" },
      {
        name: "description",
        content:
          "Track the open-source repositories you care about and watch their momentum change.",
      },
      { property: "og:title", content: previewText("Watchlist — Omnivarus") },
      {
        property: "og:description",
        content: previewText("Your tracked repositories, ranked by momentum."),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Watchlist,
});

function Watchlist() {
  const tr = useT();
  const hydrated = useHydrated();
  const { list, synced, loading, rename } = useWatchlist();
  const follows = useFollows();
  const sorted = [...list].sort();
  const { data, isPending } = useQuery({
    ...namesQuery(sorted),
    enabled: hydrated && sorted.length > 0,
  });
  // Saved names Omnivarus doesn't track yet: no reading, so a plain card with the GitHub link.
  const untracked = sorted.filter(
    (n) =>
      !(data ?? []).some(
        (r) =>
          r.full_name.toLowerCase() === n.toLowerCase() ||
          r.savedAs.some((s) => s.toLowerCase() === n.toLowerCase()),
      ),
  );
  // A saved repo that moved or was renamed on GitHub is kept under its current name.
  const moved = (data ?? []).flatMap((r) => r.savedAs.map((from) => ({ from, to: r.full_name })));
  const movedKey = moved.map((m) => `${m.from}>${m.to}`).join("|");
  useEffect(() => {
    for (const m of moved) {
      void rename(m.from, m.to);
      toast(
        tr("{from} moved on GitHub and is now {to}. Your watchlist was updated.", {
          from: m.from,
          to: m.to,
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per set of moved names
  }, [movedKey]);

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div>
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Watchlist")}</span>
            </Breadcrumbs>
          }
          label={tr("Tracked repos")}
          title={tr("Watchlist")}
          intro={
            synced
              ? tr("Synced to your account. Ranked by momentum.")
              : tr("Saved on this device. Ranked by momentum.")
          }
        />
        {/* The line keeps its space while the page starts, so nothing below jumps. */}
        {!hydrated || !synced ? (
          <p className={cn("mt-2 text-sm text-muted-foreground", !hydrated && "invisible")}>
            <Link to="/auth" className="text-signal underline underline-offset-4">
              {tr("Sign in")}
            </Link>{" "}
            {tr("to keep it on every device.")}
          </p>
        ) : null}

        {!hydrated || loading ? (
          <StateBox kind="loading" className="mt-10">
            {tr("Loading watchlist…")}
          </StateBox>
        ) : sorted.length === 0 ? (
          <div className="card mt-10 items-center p-10 text-center">
            <p className="display-sm">{tr("Nothing on watch yet")}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {tr("Tap the bookmark on any repository to track it here.")}
            </p>
            <Link
              to="/screener"
              className="label-mono mt-6 inline-flex min-h-11 items-center bg-signal px-5 py-3 font-bold text-primary-foreground"
            >
              {tr("Open the screener")}
            </Link>
          </div>
        ) : isPending ? (
          <StateBox kind="loading" className="mt-10">
            {tr("Loading {length} repos…", { length: sorted.length })}
          </StateBox>
        ) : (
          <>
            <WatchlistChanges repos={data ?? []} />
            {/* One card per repo, the Screener's card, so a watched repo looks the same everywhere. */}
            <ul className="list-fade mt-10 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {(data ?? []).map((repo, i) => (
                <li key={repo.id} className="min-w-0">
                  <RepoCard repo={repo} rank={i + 1} description />
                </li>
              ))}
              {untracked.map((n) => (
                <li key={n} className="card min-w-0">
                  <span className="flex h-6 items-start">
                    <span className="card-tab">{tr("Not tracked yet")}</span>
                  </span>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 pt-3">
                    <p className="font-mono text-sm break-words [overflow-wrap:anywhere]">{n}</p>
                    <WatchButton fullName={n} />
                  </div>
                  <p className="mt-3 px-4 pb-4 text-sm text-muted-foreground">
                    {tr("Saved, not tracked by Omnivarus yet, so no momentum reading")}
                  </p>
                  <div className="card-foot px-4 py-3">
                    <span className="label-mono text-muted-foreground">GitHub</span>
                    <a
                      href={`https://github.com/${n}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-cut min-h-11 md:pointer-fine:min-h-9"
                    >
                      {tr("See it on GitHub")}{" "}
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                      <span className="sr-only"> {n}</span>
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Export and import sit under the list: it appears after loading, so above the list it pushed everything down. */}
        {/* Always laid out, hidden until the lists load, so the sections below don't jump. */}
        <WatchlistTransfer
          className={cn(
            "mt-10",
            !(hydrated && !loading && !follows.loading) && "pointer-events-none invisible",
          )}
        />

        <div className="mt-14">
          <SectionLabel>{tr("Builders you follow")}</SectionLabel>
          {!hydrated || follows.loading ? (
            <StateBox kind="loading" className="mt-4">
              {tr("Loading builders…")}
            </StateBox>
          ) : follows.list.length === 0 ? (
            <StateBox className="mt-4">
              {tr("Nobody followed yet. Tap Follow on any")}{" "}
              <Link to="/authors" className="text-signal underline underline-offset-4">
                {tr("builder")}
              </Link>{" "}
              {tr("to keep them here.")}
            </StateBox>
          ) : (
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {follows.list.map((login) => (
                <li key={login} className="card min-w-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                    <Link
                      to="/author/$login"
                      params={{ login }}
                      className="flex min-w-0 items-center gap-3 hover:text-signal"
                    >
                      <img
                        src={`https://github.com/${login}.png?size=80`}
                        alt=""
                        width={40}
                        height={40}
                        loading="lazy"
                        className="avatar size-10 shrink-0"
                      />
                      <span className="font-mono text-sm break-words [overflow-wrap:anywhere]">
                        {login}
                      </span>
                    </Link>
                    <FollowButton login={login} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

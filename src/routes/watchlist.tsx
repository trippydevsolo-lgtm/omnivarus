import { useQuery } from "@tanstack/react-query";
import { previewText } from "@/lib/feeds";
import { useEffect } from "react";
import { toast } from "sonner";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";

import { FollowButton } from "@/components/follow-button";
import { Breadcrumbs, PageHeader, StateBox } from "@/components/kit";
import { RepoLine, SectionLabel, WatchButton } from "@/components/repo-bits";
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
      <div className="max-w-4xl">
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
          <div className="mt-10 border border-dashed border-border p-10 text-center">
            <p className="font-display text-xl font-bold">{tr("Nothing on watch yet")}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {tr("Tap the bookmark on any repository to track it here.")}
            </p>
            <Link
              to="/screener"
              className="label-mono mt-6 inline-block bg-signal px-5 py-3 font-bold text-primary-foreground"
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
            <div className="mt-10 border border-border">
              {(data ?? []).map((repo, i) => (
                <div
                  key={repo.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border last:border-b-0 [&>div:first-child]:border-b-0"
                >
                  <RepoLine repo={repo} rank={i + 1} />
                  <div className="px-3">
                    <WatchButton fullName={repo.full_name} />
                  </div>
                </div>
              ))}
              {sorted
                .filter(
                  (n) =>
                    !(data ?? []).some(
                      (r) =>
                        r.full_name.toLowerCase() === n.toLowerCase() ||
                        r.savedAs.some((s) => s.toLowerCase() === n.toLowerCase()),
                    ),
                )
                .map((n) => (
                  <div
                    key={n}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <a
                        href={`https://github.com/${n}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate font-mono text-sm hover:text-signal"
                      >
                        {n}
                      </a>
                      <p className="label-mono mt-1 text-muted-foreground">
                        {tr("Saved, not tracked by Omnivarus yet, so no momentum reading")}
                      </p>
                    </div>
                    <div className="px-3">
                      <WatchButton fullName={n} />
                    </div>
                  </div>
                ))}
            </div>
          </>
        )}

        {/* Export and import sit under the list: it appears after loading, so above the list it pushed everything down. */}
        {hydrated && !loading && !follows.loading ? <WatchlistTransfer className="mt-10" /> : null}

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
            <ul className="mt-4 border border-border">
              {follows.list.map((login) => (
                <li
                  key={login}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0"
                >
                  <Link
                    to="/author/$login"
                    params={{ login }}
                    className="flex min-w-0 items-center gap-3 hover:text-signal"
                  >
                    <img
                      src={`https://github.com/${login}.png?size=64`}
                      alt=""
                      width={28}
                      height={28}
                      loading="lazy"
                      className="size-7 shrink-0 border border-border"
                    />
                    <span className="truncate font-mono text-sm">{login}</span>
                  </Link>
                  <FollowButton login={login} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";

import { Breadcrumbs, PageHeader, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { useFollows } from "@/hooks/use-follows";
import { useWatchlist } from "@/hooks/use-watchlist";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [{ title: "Your profile — Omnivarus" }, { name: "robots", content: "noindex" }],
  }),
  component: Profile,
});

const PROVIDER: Record<string, string> = {
  google: "Google",
  lovable: "Lovable",
  github: "GitHub",
  email: "Email",
};
const text = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);

function Profile() {
  const hydrated = useHydrated();
  const user = useSessionUser();
  const watch = useWatchlist();
  const follows = useFollows();
  const { data: account } = useQuery({
    queryKey: ["profile", user?.id ?? "none"],
    enabled: user !== null,
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      const meta = data.user.user_metadata as Record<string, unknown>;
      return {
        name: text(meta["full_name"]) ?? text(meta["name"]),
        avatar: text(meta["avatar_url"]) ?? text(meta["picture"]),
        providers: data.user.app_metadata.providers ?? [],
        // Filled once GitHub sign-in is added: the GitHub login this account has proven it owns.
        github: (data.user.app_metadata.providers ?? []).includes("github")
          ? text(meta["user_name"])
          : null,
        since: data.user.created_at,
      };
    },
  });

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-4xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <span>Profile</span>
            </Breadcrumbs>
          }
          label="Your account"
          title="Profile"
          intro={
            user
              ? "What Omnivarus keeps for your account."
              : "You are browsing without an account. Everything below is saved on this device."
          }
        />

        {!hydrated ? (
          <StateBox kind="loading" className="mt-10">
            Loading profile…
          </StateBox>
        ) : (
          <>
            {user ? (
              <div className="mt-8 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border border-border bg-surface p-5">
                {account?.avatar ? (
                  <img
                    src={account.avatar}
                    alt=""
                    width={64}
                    height={64}
                    referrerPolicy="no-referrer"
                    className="size-16 border border-border"
                  />
                ) : (
                  <span
                    className="flex size-16 items-center justify-center border border-border font-display text-2xl text-signal"
                    aria-hidden="true"
                  >
                    {(account?.name ?? user.email ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold">
                    {account?.name ?? "Member"}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {user.email ?? "No email on this account"}
                  </p>
                  {account ? (
                    <p className="label-mono mt-2 text-muted-foreground">
                      Signed in with{" "}
                      {account.providers.map((p) => PROVIDER[p] ?? p).join(", ") || "your account"}{" "}
                      · member since {account.since.slice(0, 10)}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-8 border border-dashed border-border p-6">
                <p className="text-sm text-muted-foreground">
                  Sign in to keep your watchlist and followed builders on every device, post in
                  discussions, vote and start scans.
                </p>
                <Link
                  to="/auth"
                  className="label-mono mt-4 inline-flex min-h-11 items-center bg-signal px-5 font-bold text-primary-foreground"
                >
                  Sign in
                </Link>
              </div>
            )}

            <TileGrid className="mt-8 grid-cols-2">
              <Tile
                label="Repos on your watchlist"
                pending={watch.loading}
                value={watch.list.length}
                hint={watch.synced ? "Synced to your account" : "Saved on this device"}
              />
              <Tile
                label="Builders you follow"
                pending={follows.loading}
                value={follows.list.length}
                hint={follows.synced ? "Synced to your account" : "Saved on this device"}
              />
            </TileGrid>
            <p className="label-mono mt-3">
              <Link to="/watchlist" className="text-signal underline underline-offset-4">
                Open your watchlist and builders
              </Link>
            </p>

            <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
              <Panel
                level={2}
                title="Repo owner verification"
                note="Verification will only ever read your public GitHub name. It is not available yet."
              >
                {account?.github ? (
                  <p className="border border-signal p-4 text-sm">
                    Verified as <span className="font-mono text-signal">{account.github}</span> on
                    GitHub.
                  </p>
                ) : (
                  <StateBox>
                    Coming later: sign in with GitHub to prove you own a repository or builder page
                    on Omnivarus.
                  </StateBox>
                )}
              </Panel>
              <Panel level={2} title="Your data">
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>Your posts can be deleted from any discussion you posted in.</li>
                  <li>
                    Your email address is never shown to other visitors, and never used as your name
                    on posts.
                  </li>
                  <li>
                    Posts show the name and picture from your sign-in provider. You can post 5 times
                    a minute and 30 times a day.
                  </li>
                  <li>
                    <Link to="/privacy" className="text-signal underline underline-offset-4">
                      Privacy policy
                    </Link>
                  </li>
                </ul>
                {user ? (
                  <button
                    type="button"
                    onClick={() => void supabase.auth.signOut()}
                    className="btn-danger mt-5"
                  >
                    Sign out
                  </button>
                ) : null}
              </Panel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

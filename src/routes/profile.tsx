import { msg } from "@/i18n/messages";
import { previewText } from "@/lib/feeds";
import { Rich } from "@/i18n/rich";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useT } from "@/i18n";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";

import {
  Breadcrumbs,
  DocsLink,
  PageHeader,
  Panel,
  StateBox,
  Tile,
  TileGrid,
} from "@/components/kit";
import { useFollows } from "@/hooks/use-follows";
import { useWatchlist } from "@/hooks/use-watchlist";
import { supabase } from "@/integrations/supabase/client";
import { downloadMyData } from "@/lib/my-data.functions";
import { exportFileName } from "@/lib/my-data";
import { useSessionUser } from "@/lib/session";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your profile — Omnivarus" },
      {
        name: "description",
        content: "Your Omnivarus watchlist, saved repos and account settings.",
      },
      { property: "og:title", content: previewText("Your profile — Omnivarus") },
      {
        property: "og:description",
        content: previewText("Your Omnivarus watchlist, saved repos and account settings."),
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Profile,
});

const PROVIDER: Record<string, string> = {
  google: "Google",
  lovable: "Lovable",
  github: "GitHub",
  // GitHub sign-in runs through WorkOS, which the backend names custom:app-oidc (see auth.tsx).
  "custom:app-oidc": "GitHub",
  email: "Email",
};
const text = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);

function Profile() {
  const tr = useT();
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
      {/* min-height keeps the footer below the fold while the account loads, so nothing jumps. */}
      <div className="mx-auto min-h-[80svh] max-w-4xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Profile")}</span>
            </Breadcrumbs>
          }
          label={tr("Your account")}
          title={tr("Profile")}
          intro={
            user
              ? "What Omnivarus keeps for your account."
              : "You are browsing without an account. Everything below is saved on this device."
          }
        />

        {!hydrated ? (
          <StateBox kind="loading" className="mt-10">
            {tr("Loading profile…")}
          </StateBox>
        ) : (
          <>
            {user ? (
              <div className="card mt-8 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-5">
                <span className="card-tab col-span-2 -ms-5 -mt-5 w-fit">{tr("Signed in")}</span>
                {account?.avatar ? (
                  <img
                    src={account.avatar}
                    alt=""
                    width={64}
                    height={64}
                    referrerPolicy="no-referrer"
                    className="avatar size-16"
                  />
                ) : (
                  <span
                    className="display-md avatar flex size-16 items-center justify-center text-signal"
                    aria-hidden="true"
                  >
                    {(account?.name ?? user.email ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="display-sm break-words">{account?.name ?? tr("Member")}</p>
                  <p className="break-all text-sm text-muted-foreground">
                    {user.email ?? tr("No email on this account")}
                  </p>
                  {account ? (
                    <p className="label-mono mt-2 text-muted-foreground">
                      {tr("Signed in with {providers} · member since {date}", {
                        providers:
                          [...new Set(account.providers.map((p) => PROVIDER[p] ?? p))].join(", ") ||
                          tr("your account"),
                        date: account.since.slice(0, 10),
                      })}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="card mt-8 p-6">
                <span className="card-tab -ms-6 -mt-6 mb-4 flex w-fit">{tr("Not signed in")}</span>
                <p className="text-sm text-muted-foreground">
                  <Rich
                    text={msg(
                      "Sign in to keep your watchlist and followed builders on every device, post in discussions, vote and start scans.",
                    )}
                    parts={[]}
                  />
                </p>
                <Link to="/auth" className="btn-solid mt-4 min-h-11">
                  {tr("Sign in")}
                </Link>
              </div>
            )}

            <TileGrid className="mt-8 grid-cols-2">
              <Tile
                label={tr("Repos on your watchlist")}
                value={watch.loading ? "…" : watch.list.length}
                hint={watch.synced ? tr("Synced to your account") : tr("Saved on this device")}
              />
              <Tile
                label={tr("Builders you follow")}
                value={follows.loading ? "…" : follows.list.length}
                hint={follows.synced ? tr("Synced to your account") : tr("Saved on this device")}
              />
            </TileGrid>
            <p className="label-mono mt-3">
              <Rich
                text={msg("<0>Open your watchlist and builders</0>")}
                parts={[
                  <Link to="/watchlist" className="text-signal underline underline-offset-4" />,
                ]}
              />
            </p>

            <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
              <Panel
                level={2}
                title={tr("Repo owner verification")}
                note="Verification will only ever read your public GitHub name. It is not available yet."
              >
                {account?.github ? (
                  <p className="card p-4 text-sm">
                    <Rich
                      text={msg("Verified as <0>{login}</0> on GitHub.")}
                      vars={{ login: account.github }}
                      parts={[<span className="font-mono text-signal" />]}
                    />
                  </p>
                ) : (
                  <StateBox>
                    {tr(
                      "Coming later: sign in with GitHub to prove you own a repository or builder page on Omnivarus.",
                    )}
                  </StateBox>
                )}
              </Panel>
              <Panel level={2} title={tr("Your data")}>
                <ul className="card gap-2 p-5 text-sm text-muted-foreground">
                  <li>{tr("Your posts can be deleted from any discussion you posted in.")}</li>
                  <li>
                    <Rich
                      text={msg(
                        "Your email address is never shown to other visitors, and never used as your name on posts.",
                      )}
                      parts={[]}
                    />
                  </li>
                  <li>
                    <Rich
                      text={msg(
                        "Posts show the name and picture from your sign-in provider. You can post 5 times a minute and 30 times a day.",
                      )}
                      parts={[]}
                    />
                  </li>
                  <li>
                    <Rich
                      text={msg("<0>Privacy policy</0>")}
                      parts={[
                        <Link to="/privacy" className="text-signal underline underline-offset-4" />,
                      ]}
                    />
                  </li>
                </ul>
                {user ? (
                  <>
                    <MyDataDownload />
                    <button
                      type="button"
                      onClick={() => void supabase.auth.signOut()}
                      className="btn-danger mt-5"
                    >
                      {tr("Sign out")}
                    </button>
                  </>
                ) : null}
              </Panel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MyDataDownload() {
  const tr = useT();
  const download = useMutation({
    mutationFn: async () => {
      const text = await downloadMyData();
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = exportFileName(new Date());
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  return (
    <div className="mt-6 border-t border-border pt-5">
      <p className="text-sm text-muted-foreground">
        {tr(
          "Download a copy of everything we store for your account: sign-in details, watchlist, followed builders, votes, posts, suggestions and reports, as one JSON file.",
        )}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-line"
          onClick={() => download.mutate()}
          disabled={download.isPending}
        >
          {download.isPending ? tr("Preparing your file") : tr("Download my data")}
        </button>
        <DocsLink to="your-data">{tr("What's in the file")}</DocsLink>
      </div>
      <p role="status" className="mt-2 text-sm text-muted-foreground">
        {download.isError
          ? download.error instanceof Error && download.error.message.startsWith("Too many")
            ? tr(download.error.message)
            : tr("The file could not be made. Try again in a minute.")
          : download.isSuccess
            ? tr("Downloaded. Check your downloads folder.")
            : ""}
      </p>
    </div>
  );
}

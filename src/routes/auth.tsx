import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useT } from "@/i18n";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/repo-bits";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Omnivarus" },
      {
        name: "description",
        content: "Sign in to Omnivarus to keep your watchlist across devices.",
      },
      { property: "og:title", content: "Sign in — Omnivarus" },
      { property: "og:description", content: "Keep your watchlist across devices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

export const GITHUB_OIDC_PROVIDER = "custom:app-oidc";

function AuthPage() {
  const tr = useT();
  const user = useSessionUser();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // After sign-in, return to the page the visitor came from (stored by __root.tsx), else the watchlist.
  useEffect(() => {
    if (!user) return;
    let back = "/watchlist";
    try {
      const saved = sessionStorage.getItem("fb:returnTo");
      sessionStorage.removeItem("fb:returnTo");
      if (saved && saved.startsWith("/") && !saved.startsWith("//") && !saved.startsWith("/auth"))
        back = saved;
    } catch {
      // Storage blocked: keep the watchlist fallback.
    }
    router.history.replace(back);
  }, [user, router]);

  const signIn = async (provider: "google" | "lovable") => {
    setError(null);
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setError("Sign-in didn't complete. Please try again.");
      setBusy(false);
    }
  };

  // GitHub sign-in runs through WorkOS AuthKit, set up as the app's OIDC provider in Lovable Cloud
  // (More > Users > OIDC). The backend names that provider custom:app-oidc.
  const signInWithGitHub = async () => {
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: GITHUB_OIDC_PROVIDER as Parameters<
        typeof supabase.auth.signInWithOAuth
      >[0]["provider"],
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (err) {
      setError("Sign-in didn't complete. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <BrandMark className="size-12 text-signal" />
      <h1 className="mt-6 font-display text-3xl font-black uppercase">{tr("Sign in")}</h1>
      <p className="mt-3 text-muted-foreground">
        <Rich
          text={msg(
            "Keep your watchlist on every device. Anything you've saved on this device moves into your account.",
          )}
          parts={[]}
        />
      </p>
      <div className="mt-8 grid gap-3">
        {/* Google's neutral theme: its branding fixes these colours. */}
        <Button
          type="button"
          disabled={busy}
          onClick={() => void signIn("google")}
          className="h-11 w-full gap-2.5 rounded-none border-0 bg-[#F2F2F2] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#E4E4E4]"
        >
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            className="size-[18px]"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Continue with Google
        </Button>
        <Button
          type="button"
          disabled={busy}
          onClick={() => void signInWithGitHub()}
          className="h-11 w-full gap-2.5 rounded-none border-0 bg-[#24292F] px-3 text-sm font-medium text-white hover:bg-[#32383F]"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-[18px]" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          Continue with GitHub
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void signIn("lovable")}
          className="h-11 w-full gap-2.5 rounded-none"
        >
          <LovableMark className="size-[18px]" />
          Continue with Lovable
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-warn">
          {error}
        </p>
      ) : null}
      <p className="mt-8 text-sm text-muted-foreground">
        <Rich
          text={msg(
            "No account needed to browse — the <0>watchlist</0> also works on this device alone.",
          )}
          parts={[<Link to="/watchlist" className="text-signal underline underline-offset-4" />]}
        />
      </p>
    </div>
  );
}

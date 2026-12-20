import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useT } from "@/i18n";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/repo-bits";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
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

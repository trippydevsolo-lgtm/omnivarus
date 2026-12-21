// Shared page states: the error panel with a real retry, the skeleton shown while a page loads,
// and the slim progress bar at the top of the screen during navigation.
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { docsTo } from "@/lib/docs-topics";
import { RotateCw, WifiOff } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
/** A page-level error with Try again (refetches this page only), Go home and a link to Limitations. */
/** A plain-string message is translated here, so route errorComponents need no hook of their own. */
export function RouteError({ children, reset }: { children: ReactNode; reset?: () => void }) {
  const tr = useT();
  const message = typeof children === "string" ? tr(children) : children;
  const router = useRouter();
  const [offline, setOffline] = useState(false);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    const update = () => setOffline(typeof navigator !== "undefined" && !navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const retry = async () => {
    setRetrying(true);
    try {
      await router.invalidate();
      reset?.();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-24 sm:px-6">
      <div role="alert" className="border border-dashed border-warn/60 bg-background p-6 sm:p-8">
        <p className="label-mono flex items-center gap-2.5 text-warn">
          {offline ? (
            <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <span className="size-1.5 shrink-0 rounded-full bg-warn" aria-hidden="true" />
          )}
          <span className="min-w-0">{message}</span>
        </p>
        <p className="mt-3 max-w-prose text-sm text-muted-foreground">
          {offline
            ? tr("Your device looks offline. Omnivarus will load again once you're back online.")
            : tr(
                "Usually this is a brief hiccup reaching GitHub or our database. Your watchlist and settings are safe.",
              )}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-solid"
            onClick={() => void retry()}
            disabled={retrying}
          >
            <RotateCw className={cn("size-3.5", retrying && "animate-spin")} aria-hidden="true" />
            {retrying ? tr("Trying again") : tr("Try again")}
          </button>
          <Link to="/" className="btn-line">
            {tr("Go home")}
          </Link>
          <Link {...docsTo("limitations")} className="btn-ghost">
            {tr("Known limits")}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Skeleton shown when a page takes longer than a moment to load after a click. */
export function RoutePending() {
  const tr = useT();
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-10 sm:px-6" role="status" aria-live="polite">
      <span className="sr-only">{tr("Loading page")}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="h-3 w-40 animate-pulse bg-muted motion-reduce:animate-none" />
        <div className="h-9 w-2/3 max-w-xl animate-pulse bg-muted motion-reduce:animate-none" />
        <div className="h-4 w-full max-w-2xl animate-pulse bg-muted/70 motion-reduce:animate-none" />
        <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="space-y-2 bg-background p-4">
              <div className="h-2.5 w-16 animate-pulse bg-muted motion-reduce:animate-none" />
              <div className="h-6 w-20 animate-pulse bg-muted motion-reduce:animate-none" />
            </div>
          ))}
        </div>
        <div className="space-y-px border border-border bg-border">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 bg-background p-4">
              <div className="h-4 w-1/3 animate-pulse bg-muted motion-reduce:animate-none" />
              <div className="ml-auto h-4 w-16 animate-pulse bg-muted/70 motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Thin signal-green bar across the top while a page change is loading. Waits 150 ms to avoid flicker. */
export function NavProgress() {
  const loading = useRouterState({ select: (s) => s.status === "pending" });
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!loading) {
      setShow(false);
      return;
    }
    const t = setTimeout(() => setShow(true), 150);
    return () => clearTimeout(t);
  }, [loading]);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden transition-opacity duration-200",
        show ? "opacity-100" : "opacity-0",
      )}
    >
      <div className="nav-progress h-full w-1/3 bg-signal shadow-[var(--glow-signal)]" />
    </div>
  );
}

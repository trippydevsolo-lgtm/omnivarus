import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

// A one-time notice, not a consent prompt: Omnivarus sets no tracking or advertising cookies,
// only what the site needs to work, so there is nothing to opt into. "Got it" is remembered
// on this device only.
export const NOTICE_KEY = "firstblip:privacy-notice";
const SHOW_AFTER_MS = 2_500;

export function PrivacyNotice() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(NOTICE_KEY) !== null;
    } catch {
      seen = true; // Storage blocked: don't nag on every page.
    }
    if (seen) return;
    const t = setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);
  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(NOTICE_KEY, new Date().toISOString().slice(0, 10));
    } catch {
      // Nothing to do: it simply shows again next visit.
    }
    setOpen(false);
  };
  return (
    <section
      aria-label="Cookies and privacy"
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-2 right-2 z-40 border border-signal/60 bg-background/95 px-3 py-2.5 shadow-lg backdrop-blur-md md:bottom-6 md:left-6 md:right-auto md:max-w-md md:p-4"
    >
      <div className="flex items-center gap-3 md:block">
        <p className="min-w-0 flex-1 text-xs md:text-sm">
          <span className="font-bold">No tracking cookies here.</span>{" "}
          <span className="md:hidden">
            Only what the site needs to work.{" "}
            <Link to="/cookies" className="text-signal underline underline-offset-4">
              Cookie policy
            </Link>
          </span>
          <span className="hidden md:inline">
            Omnivarus only keeps what the site needs to work, like your watchlist and sign-in, and
            its visit stats use no cookies.
          </span>
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 md:mt-3">
          <button
            type="button"
            onClick={close}
            className="label-mono min-h-10 bg-signal px-4 py-2 text-primary-foreground hover:opacity-90"
          >
            Got it
          </button>
          <Link
            to="/cookies"
            className="label-mono hidden text-signal underline underline-offset-4 md:inline"
          >
            Cookie policy
          </Link>
          <Link
            to="/privacy"
            className="label-mono hidden text-signal underline underline-offset-4 md:inline"
          >
            Privacy
          </Link>
        </div>
      </div>
    </section>
  );
}

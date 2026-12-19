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
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 border border-signal/60 bg-background/95 p-4 shadow-lg backdrop-blur-md md:bottom-6 md:left-6 md:right-auto md:max-w-md"
    >
      <p className="text-sm">
        <span className="font-bold">No tracking cookies here.</span> Omnivarus only keeps what the
        site needs to work, like your watchlist and sign-in, and its visit stats use no cookies.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={close}
          className="label-mono bg-signal px-4 py-2 text-primary-foreground hover:opacity-90"
        >
          Got it
        </button>
        <Link to="/cookies" className="label-mono text-signal underline underline-offset-4">
          Cookie policy
        </Link>
        <Link to="/privacy" className="label-mono text-signal underline underline-offset-4">
          Privacy
        </Link>
      </div>
    </section>
  );
}

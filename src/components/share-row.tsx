import { Check, Link2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useT } from "@/i18n";

/**
 * Compact share row: Copy link, Post on X and, where the browser has one, the phone's share menu.
 * The X text is plain and factual: the page name and the link, never a claim about the repo.
 */
export function ShareRow({ url, title, xText }: { url: string; title: string; xText: string }) {
  const tr = useT();
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  // Read after mount so the server render and the first client render match.
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(tr("Could not copy. Copy the address bar instead."));
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tr("Share")}>
      <span className="label-mono text-muted-foreground">{tr("Share")}</span>
      <button type="button" onClick={copy} className="btn-ghost gap-2">
        {copied ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Link2 className="size-3.5" aria-hidden="true" />
        )}
        <span aria-live="polite">{copied ? tr("Link copied") : tr("Copy link")}</span>
      </button>
      <a
        href={`https://x.com/intent/post?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-ghost"
      >
        {tr("Post on X")}
      </a>
      {canShare ? (
        <button
          type="button"
          className="btn-ghost gap-2"
          onClick={() => navigator.share({ title, text: xText, url }).catch(() => {})}
        >
          <Share2 className="size-3.5" aria-hidden="true" /> {tr("Share…")}
        </button>
      ) : null}
    </div>
  );
}

/** Text for a dossier post on X: the repo name and what the page is, nothing more. */
export const dossierShareText = (fullName: string) =>
  `${fullName} on Omnivarus: stars and growth, measured every hour.`;

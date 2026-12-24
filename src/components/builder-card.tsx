import { Link } from "@tanstack/react-router";
import { Check, Link2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { FollowButton } from "@/components/follow-button";
import { SectorChip } from "@/components/repo-bits";
import { builderShareText, momentumShare } from "@/lib/builders";
import type { Author } from "@/lib/radar.functions";
import { formatCompact, fixed1 } from "@/lib/signals";
import { SITE_ORIGIN } from "@/lib/feeds";

import { useT } from "@/i18n";
/** One builder as a card: who, their main sector, totals, loudest repo, how they compare with the top 10%, and Follow. */
export function BuilderCard({
  author,
  rank,
  yardstick,
}: {
  author: Author;
  rank: number;
  yardstick: number;
}) {
  const tr = useT();
  const share = momentumShare(author.momentum, yardstick);
  const nameId = `builder-${author.owner}`;
  return (
    <li
      aria-labelledby={nameId}
      className="flex min-w-0 flex-col border border-border bg-background p-4 transition-colors hover:border-signal/60 focus-within:border-signal/60"
    >
      <div className="flex min-w-0 items-start gap-3">
        {author.avatar_url ? (
          <img
            src={`${author.avatar_url}&s=96`}
            alt=""
            width={40}
            height={40}
            loading="lazy"
            className="size-10 shrink-0 border border-border"
          />
        ) : (
          <span aria-hidden="true" className="size-10 shrink-0 border border-border bg-surface" />
        )}
        <div className="min-w-0 flex-1">
          <p className="num text-xs text-muted-foreground">#{String(rank).padStart(2, "0")}</p>
          <Link
            id={nameId}
            title={author.owner}
            to="/author/$login"
            params={{ login: author.owner }}
            className="block truncate font-mono text-base hover:text-signal"
          >
            {author.owner}
          </Link>
          {author.top_sector ? <SectorChip sector={author.top_sector} /> : null}
        </div>
        <FollowButton login={author.owner} />
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-3">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Repos")}</dt>
          <dd className="font-mono text-sm tabular-nums">{author.repos}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Stars")}</dt>
          <dd className="font-mono text-sm tabular-nums">{formatCompact(author.stars)}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Momentum")}</dt>
          <dd className="num text-sm text-signal">{fixed1(author.momentum)}</dd>
        </div>
      </dl>

      {share !== null ? (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="label-mono text-muted-foreground">{tr("vs top 10%")}</span>
            <span className="font-mono text-xs tabular-nums">{share}%</span>
          </div>
          <div
            role="meter"
            aria-label={tr("Momentum compared with the top 10% of builders")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={share}
            aria-valuetext={tr("{share}% of the top-10% mark for combined momentum", { share })}
            className="mt-1 h-1.5 w-full bg-surface"
          >
            <div
              className="h-full bg-signal motion-safe:transition-[width]"
              style={{ width: `${share}%` }}
            />
          </div>
        </div>
      ) : null}

      <Link
        to="/repo/$owner/$name"
        params={{ owner: author.owner, name: author.top_repo }}
        title={author.top_repo}
        className="label-mono mt-auto block truncate pt-3 text-muted-foreground hover:text-signal"
      >
        {tr("Loudest: {top_repo}", { top_repo: author.top_repo })}
      </Link>
    </li>
  );
}

/** One builder as a compact phone row: rank, avatar, name with loudest repo, momentum and Follow. */
export function BuilderRow({ author, rank }: { author: Author; rank: number }) {
  const tr = useT();
  const nameId = `builder-row-${author.owner}`;
  return (
    <li
      aria-labelledby={nameId}
      className="row-tap grid min-h-14 grid-cols-[2rem_2rem_minmax(0,1fr)_auto_auto] items-center gap-x-3 border-b border-border py-2.5 last:border-b-0 hover:bg-surface/60"
    >
      <span className="num text-xs text-muted-foreground">#{String(rank).padStart(2, "0")}</span>
      {author.avatar_url ? (
        <img
          src={`${author.avatar_url}&s=64`}
          alt=""
          width={32}
          height={32}
          loading="lazy"
          className="size-8 border border-border"
        />
      ) : (
        <span aria-hidden="true" className="size-8 border border-border bg-surface" />
      )}
      <span className="min-w-0">
        <Link
          id={nameId}
          to="/author/$login"
          params={{ login: author.owner }}
          className="row-link block truncate font-mono text-sm hover:text-signal"
        >
          {author.owner}
        </Link>
        <span className="label-mono block truncate text-muted-foreground">
          {author.repos} {author.repos === 1 ? "repo" : "repos"} · {formatCompact(author.stars)}★ ·{" "}
          {author.top_repo}
        </span>
      </span>
      <span className="text-right">
        <span className="num block text-sm text-signal">{fixed1(author.momentum)}</span>
        <span className="label-mono block text-muted-foreground">{tr("mom.")}</span>
      </span>
      <span className="row-above">
        <FollowButton login={author.owner} />
      </span>
    </li>
  );
}

/** Copy a builder's profile link, or open the device's share sheet where there is one. */
export function ShareProfile({
  login,
  repos,
  topRepo,
}: {
  login: string;
  repos: number;
  topRepo: string | null;
}) {
  const tr = useT();
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  const url = () => `${SITE_ORIGIN}/author/${encodeURIComponent(login)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      toast("Profile link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy. Copy the address bar instead.");
    }
  };
  return (
    <>
      <button type="button" onClick={copy} className="btn-ghost gap-2">
        {copied ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Link2 className="size-3.5" aria-hidden="true" />
        )}
        {copied ? tr("Copied") : tr("Copy link")}
      </button>
      {canShare ? (
        <button
          type="button"
          className="btn-ghost gap-2"
          onClick={() =>
            navigator
              .share({
                title: `${login} on Omnivarus`,
                text: builderShareText(login, repos, topRepo),
                url: url(),
              })
              .catch(() => {})
          }
        >
          <Share2 className="size-3.5" aria-hidden="true" /> {tr("Share")}
        </button>
      ) : null}
    </>
  );
}

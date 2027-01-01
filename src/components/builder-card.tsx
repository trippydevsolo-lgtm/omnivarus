import { Link } from "@tanstack/react-router";
import { Count } from "@/components/count";
import { ArrowUpRight, Check, Link2, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { FollowButton } from "@/components/follow-button";
import { SectorChip } from "@/components/repo-bits";
import { builderShareText, momentumShare } from "@/lib/builders";
import type { Author } from "@/lib/radar.functions";
import { fixed1 } from "@/lib/signals";
import { SITE_ORIGIN } from "@/lib/feeds";

import { useT } from "@/i18n";
/** One builder as a card: rank tab, who, their main sector, totals, how they compare with the top 10%,
 *  and a footer with their loudest repo and Open. Names wrap instead of being cut off. */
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
    <li aria-labelledby={nameId} className="min-w-0">
      <article className="card row-tap h-full">
        <span className="card-tab num">#{String(rank).padStart(2, "0")}</span>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 pt-3">
          {author.avatar_url ? (
            <img
              src={`${author.avatar_url}&s=96`}
              alt=""
              width={40}
              height={40}
              loading="lazy"
              className="avatar size-10 shrink-0"
            />
          ) : (
            <span aria-hidden="true" className="avatar size-10 shrink-0" />
          )}
          <div className="min-w-0">
            <Link
              id={nameId}
              to="/author/$login"
              params={{ login: author.owner }}
              className="row-link block font-mono text-base break-all hover:text-signal"
            >
              {author.owner}
            </Link>
            {author.top_sector ? <SectorChip sector={author.top_sector} /> : null}
          </div>
          <span className="row-above">
            <FollowButton login={author.owner} />
          </span>
        </div>

        <dl className="card-stats mt-4 px-4">
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Repos")}</dt>
            <dd className="mt-1 font-mono text-sm tabular-nums">{author.repos}</dd>
          </div>
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Stars")}</dt>
            <dd className="mt-1 font-mono text-sm tabular-nums">
              <Count n={author.stars} />
            </dd>
          </div>
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Momentum")}</dt>
            <dd className="num mt-1 text-sm text-signal">{fixed1(author.momentum)}</dd>
          </div>
        </dl>

        {share !== null ? (
          <div className="mt-4 px-4">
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
              aria-valuetext={tr("{share}% of the top-10% mark for best repo momentum", { share })}
              className="track mt-1 h-1.5 w-full"
            >
              <div
                className="h-full bg-signal motion-safe:transition-[width]"
                style={{ width: `${share}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="card-foot mt-4 px-4 py-3">
          <Link
            to="/repo/$owner/$name"
            params={{ owner: author.owner, name: author.top_repo }}
            className="row-above label-mono min-w-0 break-all text-muted-foreground hover:text-signal"
          >
            {tr("Loudest: {top_repo}", { top_repo: author.top_repo })}
          </Link>
          {/* The name above is the card's link for keyboards and screen readers; this is a bigger
              target for a mouse or a thumb, so it stays out of the tab order. */}
          <Link
            to="/author/$login"
            params={{ login: author.owner }}
            tabIndex={-1}
            className="row-above btn-cut min-h-11 md:pointer-fine:min-h-9"
          >
            {tr("Open")} <ArrowUpRight className="size-3" aria-hidden="true" />
            <span className="sr-only"> {author.owner}</span>
          </Link>
        </div>
      </article>
    </li>
  );
}

/** One builder as a compact phone row inside the list card: rank, avatar, name with loudest repo,
 *  momentum and Follow. Names wrap instead of being cut off. */
export function BuilderRow({ author, rank }: { author: Author; rank: number }) {
  const tr = useT();
  const nameId = `builder-row-${author.owner}`;
  return (
    <li
      aria-labelledby={nameId}
      className="row-tap grid min-h-14 grid-cols-[2rem_2rem_minmax(0,1fr)_auto_auto] items-center gap-x-3 border-b border-border/60 px-3 py-2.5 last:border-b-0 hover:bg-foreground/[0.035]"
    >
      <span className="num text-xs text-muted-foreground">#{String(rank).padStart(2, "0")}</span>
      {author.avatar_url ? (
        <img
          src={`${author.avatar_url}&s=64`}
          alt=""
          width={32}
          height={32}
          loading="lazy"
          className="avatar size-8"
        />
      ) : (
        <span aria-hidden="true" className="avatar size-8" />
      )}
      <span className="min-w-0">
        <Link
          id={nameId}
          to="/author/$login"
          params={{ login: author.owner }}
          className="row-link block font-mono text-sm break-all hover:text-signal"
        >
          {author.owner}
        </Link>
        <span className="label-mono block break-words text-muted-foreground">
          {author.repos === 1 ? tr("1 repo") : tr("{n} repos", { n: author.repos })} ·{" "}
          <Count n={author.stars} />★ · {author.top_repo}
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

import { Link } from "@tanstack/react-router";

import { FollowButton } from "@/components/follow-button";
import { DocsLink, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { FOLLOW_RANK_MIN, followTrend, type FollowTotal } from "@/lib/builders";
import { useSessionUser } from "@/lib/session";

import { useT } from "@/i18n";
/** Most followed: builders by follows made on Omnivarus, numbered only once there are enough follows to rank. Totals only, never who follows whom. */
export function FollowersBoard({ rows }: { rows: FollowTotal[] }) {
  const tr = useT();
  const t = followTrend(rows);
  const user = useSessionUser();
  return (
    <div>
      <DocsLink to="builders">{tr("How follower counts work / what isn't counted")}</DocsLink>
      <TileGrid card className="mt-8 grid-cols-1 sm:grid-cols-3">
        <Tile label={tr("Builders followed")} value={t.ranked.length} />
        <Tile label={tr("Follows on Omnivarus")} value={t.total} tone="signal" />
        <Tile label={tr("New in the last 7 days")} value={t.recent} />
      </TileGrid>
      {user ? null : (
        <p className="mt-4 text-sm text-muted-foreground">
          {tr("Follows saved on this device start counting once you")}{" "}
          <Link to="/auth" className="text-signal underline underline-offset-4">
            {tr("sign in")}
          </Link>
          .
        </p>
      )}
      <Panel
        level={2}
        className="mt-10"
        title={tr("Most followed on Omnivarus")}
        note={
          t.rankable
            ? tr("Ranked by new follows in the last 7 days, then by total follows.")
            : tr(
                "Too few follows to rank anyone yet: {total} so far. Builders are listed by total follows, then by name, and numbered ranks start at {min} follows.",
                { total: t.total, min: FOLLOW_RANK_MIN },
              )
        }
      >
        {t.ranked.length === 0 ? (
          <StateBox>
            {tr(
              "Nobody has followed a builder while signed in yet. Tap Follow on any builder to put them on this board.",
            )}
          </StateBox>
        ) : (
          <ol className={t.rankable ? "card" : "card list-none"}>
            {t.ranked.map((r, i) => (
              <li
                key={r.login}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/60 p-3 last:border-b-0"
              >
                <Link
                  to="/author/$login"
                  params={{ login: r.login }}
                  className="flex min-w-0 items-center gap-3 hover:text-signal"
                >
                  {t.rankable ? (
                    <span className="num w-6 shrink-0 text-sm text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  ) : null}
                  <img
                    src={`https://github.com/${r.login}.png?size=64`}
                    alt=""
                    width={28}
                    height={28}
                    loading="lazy"
                    className="avatar size-7 shrink-0"
                  />
                  <span className="min-w-0 font-mono text-sm break-all">{r.login}</span>
                </Link>
                <div className="flex items-center gap-3">
                  <span className="text-right">
                    <span className="num-display block text-lg text-signal">{r.follows}</span>
                    <span className="label-mono text-muted-foreground">
                      {r.follows === 1 ? "follow" : "follows"}
                      {r.recent > 0 ? tr(" · +{recent} this week", { recent: r.recent }) : ""}
                    </span>
                  </span>
                  <FollowButton login={r.login} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

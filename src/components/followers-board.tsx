import { Link } from "@tanstack/react-router";

import { FollowButton } from "@/components/follow-button";
import { DocsLink, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { followTrend, type FollowTotal } from "@/lib/builders";
import { useSessionUser } from "@/lib/session";

import { useT } from "@/i18n";
/** Followers trending: builders ranked by follows made on Omnivarus. Totals only, never who follows whom. */
export function FollowersBoard({ rows }: { rows: FollowTotal[] }) {
  const tr = useT();
  const t = followTrend(rows);
  const user = useSessionUser();
  return (
    <div>
      <p className="max-w-3xl text-muted-foreground">
        {tr(
          "Builders ranked by how many Omnivarus members follow them. Only follows made while signed in are counted, and only the totals are shown, never who follows whom. GitHub follower counts are a separate number, shown on each builder's page.",
        )}
      </p>
      <DocsLink to="builders" className="mt-3">
        {tr("How follower counts work / what isn't counted")}
      </DocsLink>
      <TileGrid className="mt-8 grid-cols-1 sm:grid-cols-3">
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
        note={tr("Ranked by new follows in the last 7 days, then by total follows.")}
      >
        {t.ranked.length === 0 ? (
          <StateBox>
            {tr(
              "Nobody has followed a builder while signed in yet. Tap Follow on any builder to put them on this board.",
            )}
          </StateBox>
        ) : (
          <ol className="border border-border">
            {t.ranked.map((r, i) => (
              <li
                key={r.login}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0"
              >
                <Link
                  to="/author/$login"
                  params={{ login: r.login }}
                  className="flex min-w-0 items-center gap-3 hover:text-signal"
                >
                  <span className="num w-6 shrink-0 text-sm text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <img
                    src={`https://github.com/${r.login}.png?size=64`}
                    alt=""
                    width={28}
                    height={28}
                    loading="lazy"
                    className="size-7 shrink-0 border border-border"
                  />
                  <span className="truncate font-mono text-sm">{r.login}</span>
                </Link>
                <div className="flex items-center gap-3">
                  <span className="text-right">
                    <span className="num block text-lg text-signal">{r.follows}</span>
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

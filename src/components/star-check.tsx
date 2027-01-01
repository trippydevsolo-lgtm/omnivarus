import { useQuery } from "@tanstack/react-query";

import { Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { MIN_SAMPLE, NEW_ACCOUNT_DAYS, NOT_PROOF, share } from "@/lib/starcheck";
import { getStarCheck } from "@/lib/starcheck.functions";
import { useT } from "@/i18n";

const HOUR = 60 * 60 * 1000;

/** Dossier panel: counts of new and empty accounts among the latest stargazers. Never names anyone. */
export function StarCheckPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const k = `${owner}/${name}`.toLowerCase();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["starcheck", k],
    queryFn: () => getStarCheck({ data: { owner, name } }),
    staleTime: HOUR,
    retry: 1,
  });
  const pct = (n: number | null) => (n === null ? "—" : `${n}%`);

  return (
    <Panel
      title={tr("Star check · latest stargazers")}
      docs="star-check"
      docsLabel={tr("How this works / what it can't tell")}
      note={tr(
        "Read live from GitHub's public activity feed when this page opens, kept for six hours, never stored. Counts only: no account is named.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Looking at recent stargazers…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read recent stargazers from GitHub just now.")}
        </StateBox>
      ) : data.result.sampled === 0 ? (
        <StateBox>{tr("No stars in GitHub's recent activity feed for this repo.")}</StateBox>
      ) : (
        <>
          <TileGrid card className="grid-cols-2 sm:grid-cols-3">
            <Tile label={tr("Stargazers looked at")} value={data.result.sampled} />
            <Tile
              label={tr("New accounts (under {n} days)", { n: NEW_ACCOUNT_DAYS })}
              value={data.result.newAccounts}
              hint={pct(share(data.result.newAccounts, data.result))}
            />
            <Tile
              label={tr("Empty accounts")}
              value={data.result.emptyAccounts}
              hint={pct(share(data.result.emptyAccounts, data.result))}
            />
          </TileGrid>
          <p className="mt-3 text-sm text-muted-foreground">
            {tr(
              "Empty means no public repos, no followers and following nobody. New means the account was under {n} days old when it starred.",
              { n: NEW_ACCOUNT_DAYS },
            )}
            {data.result.gone > 0
              ? ` ${tr("{n} of these accounts no longer exist on GitHub.", { n: data.result.gone })}`
              : ""}
          </p>
          {data.result.sampled < MIN_SAMPLE ? (
            <p className="label-mono mt-2 text-muted-foreground">
              {tr("Too few recent stars to read anything into.")}
            </p>
          ) : null}
          <p className="mt-3 border-l-2 border-border pl-3 text-xs text-muted-foreground">
            {tr(NOT_PROOF)}
          </p>
        </>
      )}
    </Panel>
  );
}

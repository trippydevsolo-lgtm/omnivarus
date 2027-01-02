// Builder profile: where the tracked portfolio's 7-day growth comes from, and which sectors it sits in.
import { Link } from "@tanstack/react-router";

import { Count } from "@/components/count";
import { TapTip, Panel, T, Tile } from "@/components/kit";
import { cn } from "@/lib/utils";
import { SectorChip } from "@/components/repo-bits";
import {
  builderConcentration,
  sectorFootprint,
  type PortfolioInput,
} from "@/lib/builder-portfolio";

import { useT } from "@/i18n";

const pct = (share: number) => `${Math.round(share * 100)}%`;

/** The tile that replaces Combined momentum: share of 7-day star gain from the top repo. */
export function ConcentrationTile({ repos }: { repos: PortfolioInput[] }) {
  const tr = useT();
  const c = builderConcentration(repos);
  if (c.verdict === "insufficient")
    return (
      <Tile
        label={tr("Growth from top repo")}
        value="—"
        tone="muted"
        hint={tr("Needs 3 or more tracked repos with a measured 7-day reading")}
      />
    );
  if (c.verdict === "quiet" || !c.top || c.topShare === null)
    return (
      <Tile
        label={tr("Growth from top repo")}
        value="—"
        tone="muted"
        hint={tr("No measured star gain in the last 7 days")}
      />
    );
  return (
    <Tile
      label={tr("Growth from top repo")}
      value={pct(c.topShare)}
      hint={tr("{repo}: {gained} of {total} stars gained in 7 days", {
        repo: c.top.full_name.split("/")[1] ?? c.top.full_name,
        gained: c.top.gained.toLocaleString("en-US"),
        total: c.gained.toLocaleString("en-US"),
      })}
    />
  );
}

/** One row per sector, shown once the tracked repos sit in two or more sectors. */
export function SectorFootprint({ repos }: { repos: PortfolioInput[] }) {
  const tr = useT();
  const rows = sectorFootprint(repos);
  if (rows.length < 2) return null;
  const c = builderConcentration(repos);
  return (
    <Panel
      level={2}
      title={tr("Sector footprint")}
      note={
        c.verdict === "one"
          ? tr(
              "Tracked repos sit in {n} sectors. Most of the last 7 days' measured star gain came from one repo.",
              { n: rows.length },
            )
          : tr("Tracked repos sit in {n} sectors.", { n: rows.length })
      }
      className="mt-12"
    >
      <div className="card mt-4 overflow-x-auto">
        <table className={cn(T.table, "min-w-[22rem]")}>
          <thead>
            <tr className={T.headRow}>
              <th scope="col" className={T.th}>
                {tr("Sector")}
              </th>
              <th scope="col" className={T.thNum}>
                {tr("Repos")}
              </th>
              <th scope="col" className={T.thNum}>
                {tr("Stars")}
              </th>
              <th scope="col" className={T.thNum}>
                {tr("7-day stars")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sector} className={T.row}>
                <th scope="row" className={cn(T.td, "text-left font-normal")}>
                  <Link
                    to="/sector/$name"
                    params={{ name: r.sector }}
                    className="inline-flex min-h-11 items-center hover:text-signal md:min-h-0"
                  >
                    <SectorChip sector={r.sector} />
                  </Link>
                </th>
                <td className={cn(T.tdNum, "num-display")}>{r.repos}</td>
                <td className={cn(T.tdNum, "num-display")}>
                  <Count n={r.stars} />
                </td>
                <td className={cn(T.tdNum, "num-display")}>
                  {r.measured === 0 ? (
                    <TapTip note={tr("Not measured yet")} className="text-muted-foreground">
                      —<span className="sr-only">{tr("Not measured yet")}</span>
                    </TapTip>
                  ) : (
                    `+${r.gained.toLocaleString("en-US")}`
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          "7-day stars counts only repos with a measured 7-day reading. A dash means none in that sector has one yet. Sectors are how Omnivarus sorts the repos, not a label the builder chose.",
        )}
      </p>
    </Panel>
  );
}

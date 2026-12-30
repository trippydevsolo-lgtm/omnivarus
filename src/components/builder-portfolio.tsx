// Builder profile: where the tracked portfolio's 7-day growth comes from, and which sectors it sits in.
import { Link } from "@tanstack/react-router";

import { Count } from "@/components/count";
import { Panel, Tile } from "@/components/kit";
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
      <div className="panel mt-4 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-sm">
          <thead>
            <tr className="label-mono text-left text-muted-foreground">
              <th scope="col" className="px-4 py-2 font-normal">
                {tr("Sector")}
              </th>
              <th scope="col" className="px-4 py-2 text-right font-normal">
                {tr("Repos")}
              </th>
              <th scope="col" className="px-4 py-2 text-right font-normal">
                {tr("Stars")}
              </th>
              <th scope="col" className="px-4 py-2 text-right font-normal">
                {tr("7-day stars")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sector} className="border-t border-border">
                <th scope="row" className="px-4 py-2 text-left font-normal">
                  <Link
                    to="/sector/$name"
                    params={{ name: r.sector }}
                    className="inline-flex min-h-11 items-center hover:text-signal md:min-h-0"
                  >
                    <SectorChip sector={r.sector} />
                  </Link>
                </th>
                <td className="num-display px-4 py-2 text-right tabular-nums">{r.repos}</td>
                <td className="num-display px-4 py-2 text-right tabular-nums">
                  <Count n={r.stars} />
                </td>
                <td className="num-display px-4 py-2 text-right tabular-nums">
                  {r.measured === 0 ? (
                    <span className="text-muted-foreground" title={tr("Not measured yet")}>
                      —
                    </span>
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

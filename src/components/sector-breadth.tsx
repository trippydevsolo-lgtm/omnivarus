import { Link } from "@tanstack/react-router";

import { SectionLabel } from "@/components/repo-bits";
import { StateBox } from "@/components/kit";
import { msg, useNum, useT } from "@/i18n";
import { BREADTH_MIN_MEASURED, type Breadth, type BreadthVerdict } from "@/lib/sector-breadth";

const VERDICT: Record<BreadthVerdict, { title: string; body: string; tone: string }> = {
  broad: {
    title: msg("Broad: growth is spread across many repos"),
    body: msg("No single repo carries the week, and the top three brought under 60% of its stars."),
    tone: "text-signal",
  },
  few: {
    title: msg("Led by a few: three repos brought most of the week's stars"),
    body: msg("Most of the sector is quieter than its total suggests."),
    tone: "text-foreground",
  },
  one: {
    title: msg("One hit: one repo brought half or more of the week's stars"),
    body: msg("The sector's total mostly reflects that repo, not the rest."),
    tone: "text-hot",
  },
  quiet: {
    title: msg("Quiet: no measured repo gained stars this week"),
    body: msg("Nothing to spread yet."),
    tone: "text-muted-foreground",
  },
  insufficient: {
    title: msg("Too few measured repos to tell"),
    body: msg(
      "A verdict needs at least {min} repos with a measured 7-day reading, and a measured reading for at least a quarter of the sector.",
    ),
    tone: "text-muted-foreground",
  },
};

/** Is growth broad or one hit? Answered from measured 7-day readings only. */
export function SectorBreadth({ breadth: b }: { breadth: Breadth | null }) {
  const tr = useT();
  const num = useNum();
  if (!b) return <StateBox>{tr("Growth spread could not load. Try again shortly.")}</StateBox>;
  const v = VERDICT[b.verdict];
  const top1 = b.topShare ?? 0;
  const next2 = Math.max(0, (b.top3Share ?? 0) - top1);
  const rest = b.gained > 0 ? Math.max(0, 1 - top1 - next2) : 0;
  // Whole percents that add up to 100, so the three labels never read 101%.
  const p1 = Math.round(top1 * 100);
  const p2 = Math.round((top1 + next2) * 100) - p1;
  const p3 = b.gained > 0 ? 100 - p1 - p2 : 0;
  return (
    <div className="flex h-full flex-col">
      <SectionLabel>{tr("Is growth broad or one hit?")}</SectionLabel>
      <div className="card mt-4 flex-1 space-y-4 p-4">
        <span className="card-tab -ms-4 -mt-4 flex w-fit">{tr("Last 7 days")}</span>
        <div>
          <p className={`font-display text-base ${v.tone}`}>{tr(v.title)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(v.body, { min: BREADTH_MIN_MEASURED })}
          </p>
        </div>
        {b.gained > 0 ? (
          <>
            <div
              className="track flex h-4 overflow-hidden"
              role="img"
              aria-label={tr(
                "Top repo {top}, next two {next}, everyone else {rest} of the week's stars",
                { top: `${p1}%`, next: `${p2}%`, rest: `${p3}%` },
              )}
            >
              <span className="bg-hot" style={{ flexGrow: top1 }} />
              <span className="hue-bg" style={{ flexGrow: next2 }} />
              <span className="bg-foreground/35" style={{ flexGrow: rest }} />
            </div>
            <p className="label-mono flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span className="text-hot">{tr("Top repo {n}", { n: `${p1}%` })}</span>
              <span className="hue-text">{tr("Next two {n}", { n: `${p2}%` })}</span>
              <span className="text-foreground/70">{tr("Everyone else {n}", { n: `${p3}%` })}</span>
            </p>
          </>
        ) : null}
        <dl className="card-stats max-md:grid-flow-row max-md:grid-cols-2 max-md:gap-y-4 [&>div]:flex [&>div]:flex-col [&>div>dt]:mb-auto max-md:[&>div:nth-child(odd)]:ps-0 max-md:[&>div:nth-child(odd)]:shadow-none border-t border-border pt-4">
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">
              {tr("Stars gained, latest 7-day reading")}
            </dt>
            <dd className="num mt-auto pt-1 text-lg">{num(b.gained)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Measured repos that grew")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {tr("{grew} of {measured}", { grew: b.grew, measured: b.measured })}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Half the gain came from")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {b.halfBy === null ? "—" : tr("{n} repos", { n: b.halfBy })}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Measured")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {tr("{measured} of {tracked}", { measured: b.measured, tracked: b.tracked })}
            </dd>
          </div>
        </dl>
        {b.top.length > 0 ? (
          <ol className="space-y-1 text-sm">
            {b.top.map((t, i) => {
              const [owner, repo] = t.full_name.split("/");
              return (
                <li key={t.full_name} className="flex min-w-0 items-baseline gap-2">
                  <span className="num w-4 shrink-0 text-xs text-muted-foreground">{i + 1}</span>
                  <Link
                    to="/repo/$owner/$name"
                    params={{ owner: owner ?? "", name: repo ?? "" }}
                    className="block min-w-0 break-all py-0.5 font-mono hover:underline"
                  >
                    {t.full_name}
                  </Link>
                  <span className="num ml-auto shrink-0 text-muted-foreground">
                    +{num(t.gained)}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {tr(
            "Stars gained are worked out from each repo's stored, measured 7-day growth. Repos without a measured reading are left out, and lost stars don't cancel gains. One hit means one repo brought half or more; led by a few means the top three brought 60% or more. Small sectors lean towards a few by nature.",
          )}{" "}
          {tr(
            "Each repo's latest 7-day reading can end at a different time, so this total can differ from the day-by-day figures further down, which add up whole recorded days.",
          )}
        </p>
      </div>
    </div>
  );
}

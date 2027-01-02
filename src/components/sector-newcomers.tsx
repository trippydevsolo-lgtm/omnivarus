import { Link } from "@tanstack/react-router";

import { SectionLabel } from "@/components/repo-bits";
import { StateBox } from "@/components/kit";
import { msg, useNum, useT } from "@/i18n";
import { BREADTH_MIN_MEASURED } from "@/lib/sector-breadth";
import {
  NEWCOMER_DAYS,
  NEWCOMERS_MIN,
  type NewcomerVerdict,
  type Newcomers,
} from "@/lib/sector-newcomers";

const VERDICT: Record<NewcomerVerdict, { title: string; body: string; tone: string }> = {
  winning: {
    title: msg("Newcomers are winning: half or more of the week's stars"),
    body: msg("Repos under {days} days old brought most of this sector's growth."),
    tone: "text-signal",
  },
  above: {
    title: msg("Newcomers are punching above their weight"),
    body: msg("Their share of the week's stars is well above their share of repos."),
    tone: "text-signal",
  },
  inLine: {
    title: msg("Newcomers are keeping pace"),
    body: msg("Their share of the week's stars is close to their share of repos."),
    tone: "text-foreground",
  },
  behind: {
    title: msg("Established repos lead"),
    body: msg("Newcomers got well under their share of the week's stars."),
    tone: "text-foreground",
  },
  none: {
    title: msg("No newcomers with a measured reading"),
    body: msg("Every measured repo here is older than {days} days."),
    tone: "text-muted-foreground",
  },
  fewNew: {
    title: msg("Too few newcomers to tell"),
    body: msg("A verdict needs at least {min} newcomers with a measured 7-day reading."),
    tone: "text-muted-foreground",
  },
  quiet: {
    title: msg("Quiet: no measured repo gained stars this week"),
    body: msg("Nothing to share out yet."),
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

const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);

/** Are newcomers winning? Answered from GitHub creation dates and measured 7-day readings only. */
export function SectorNewcomers({ newcomers: n }: { newcomers: Newcomers | null }) {
  const tr = useT();
  const num = useNum();
  if (!n) return <StateBox>{tr("Newcomers could not load. Try again shortly.")}</StateBox>;
  const v = VERDICT[n.verdict];
  const min = n.verdict === "fewNew" ? NEWCOMERS_MIN : BREADTH_MIN_MEASURED;
  // No bars without a verdict, so a thin sample never looks like a finding.
  const showBars =
    n.gained > 0 && n.repoShare !== null && n.verdict !== "insufficient" && n.verdict !== "fewNew";
  return (
    <div className="flex h-full flex-col">
      <SectionLabel>{tr("Are newcomers winning?")}</SectionLabel>
      <div className="card mt-4 flex-1 space-y-4 p-4">
        <span className="card-tab -ms-4 -mt-4 flex w-fit">{tr("Last 7 days")}</span>
        <div>
          <p className={`font-display text-base ${v.tone}`}>{tr(v.title)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(v.body, { days: NEWCOMER_DAYS, min })}
          </p>
        </div>
        {showBars ? (
          <div className="space-y-2">
            {[
              { label: tr("Share of measured repos"), share: n.repoShare ?? 0 },
              { label: tr("Share of the week's stars"), share: n.gainShare ?? 0 },
            ].map((b) => (
              <div key={b.label}>
                <div className="label-mono flex justify-between gap-2 text-muted-foreground">
                  <span>{b.label}</span>
                  <span className="num text-foreground">{pct(b.share)}</span>
                </div>
                <div
                  className="track mt-1 h-2 overflow-hidden"
                  role="img"
                  aria-label={`${b.label}: ${pct(b.share)}`}
                >
                  <span className="hue-bg block h-full" style={{ width: `${b.share * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        ) : null}
        <dl className="card-stats max-md:grid-flow-row max-md:grid-cols-2 max-md:gap-y-4 [&>div]:flex [&>div]:flex-col [&>div>dt]:mb-auto max-md:[&>div:nth-child(odd)]:ps-0 max-md:[&>div:nth-child(odd)]:shadow-none border-t border-border pt-4">
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">
              {tr("Newcomers, under {days} days", { days: NEWCOMER_DAYS })}
            </dt>
            <dd className="num mt-auto pt-1 text-lg">
              {tr("{n} of {total}", { n: num(n.newTracked), total: num(n.tracked) })}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Newcomers measured")}</dt>
            <dd className="num mt-auto pt-1 text-lg">{num(n.newMeasured)}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Their stars, 7d")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {tr("{n} of {total}", { n: num(n.newGained), total: num(n.gained) })}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Top newcomer's part")}</dt>
            <dd className="num mt-auto pt-1 text-lg">{pct(n.topNewShare)}</dd>
          </div>
        </dl>
        {n.top.length > 0 ? (
          <ol className="space-y-1 text-sm">
            {n.top.map((t, i) => {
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
                  <span className="label-mono shrink-0 text-muted-foreground">
                    {tr("{n}d old", { n: t.days })}
                  </span>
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
            "A newcomer is a repo created on GitHub in the last {days} days. Stars come from each repo's stored, measured 7-day growth; repos without a reading are left out. Omnivarus only tracks repos that are already getting attention, so this compares newcomers that broke through with older repos, not every new repo on GitHub. When one newcomer holds most of their part, read it as one hit.",
            { days: NEWCOMER_DAYS },
          )}
        </p>
      </div>
    </div>
  );
}

import { Link } from "@tanstack/react-router";

import { SectionLabel } from "@/components/repo-bits";
import { StateBox } from "@/components/kit";
import { msg, useNum, useT } from "@/i18n";
import {
  ACTIVITY_MIN_KNOWN,
  type Activity,
  type ActivityBand,
  type ActivityVerdict,
} from "@/lib/sector-activity";

const VERDICT: Record<ActivityVerdict, { title: string; body: string; tone: string }> = {
  active: {
    title: msg("Alive: most repos had commits this week"),
    body: msg("Seven in ten or more of the repos we could check had at least one commit."),
    tone: "text-signal",
  },
  mixed: {
    title: msg("Mixed: a good share went quiet this week"),
    body: msg("Between four and seven in ten of the repos we could check had a commit."),
    tone: "text-foreground",
  },
  quiet: {
    title: msg("Mostly quiet: few repos had commits this week"),
    body: msg("Under four in ten of the repos we could check had a commit."),
    tone: "text-warn",
  },
  insufficient: {
    title: msg("Too few repos checked to tell"),
    body: msg("A verdict needs a commit count for at least {min} repos."),
    tone: "text-muted-foreground",
  },
};

const BANDS: { key: ActivityBand; label: string; bar: string; text: string }[] = [
  { key: "busy", label: msg("Busy, 10+ commits"), bar: "bg-signal", text: "text-signal" },
  { key: "some", label: msg("Some, 1 to 9"), bar: "bg-signal/50", text: "text-foreground" },
  {
    key: "quiet",
    label: msg("Quiet this week"),
    bar: "bg-foreground/35",
    text: "text-foreground/70",
  },
  { key: "stale", label: msg("No push in 30 days"), bar: "bg-warn", text: "text-warn" },
  {
    key: "archived",
    label: msg("Archived"),
    bar: "bg-foreground/15",
    text: "text-muted-foreground",
  },
];

/** Is a sector alive or stale? Answered from stored commit counts only. */
export function SectorActivity({ activity: a }: { activity: Activity | null }) {
  const tr = useT();
  const num = useNum();
  if (!a) return <StateBox>{tr("Activity could not load. Try again shortly.")}</StateBox>;
  const v = VERDICT[a.verdict];
  const shown = BANDS.filter((b) => a.bands[b.key] > 0);
  const quietPct = a.gained > 0 ? Math.round((a.gainedQuiet / a.gained) * 100) : null;
  return (
    <div className="flex h-full flex-col">
      <SectionLabel>{tr("Is it alive or stale?")}</SectionLabel>
      <div className="card mt-4 flex-1 space-y-4 p-4">
        <span className="card-tab -ms-4 -mt-4 flex w-fit">{tr("Last 7 days")}</span>
        <div>
          <p className={`font-display text-base ${v.tone}`}>{tr(v.title)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(v.body, { min: ACTIVITY_MIN_KNOWN })}
          </p>
        </div>
        {a.known > 0 ? (
          <>
            <div
              className="track flex h-4 overflow-hidden"
              role="img"
              aria-label={shown.map((b) => `${tr(b.label)}: ${num(a.bands[b.key])}`).join(", ")}
            >
              {shown.map((b) => (
                <span key={b.key} className={b.bar} style={{ flexGrow: a.bands[b.key] }} />
              ))}
            </div>
            <ul className="label-mono flex flex-wrap gap-x-4 gap-y-1">
              {shown.map((b) => (
                <li key={b.key} className={b.text}>
                  {tr(b.label)} <span className="num">{num(a.bands[b.key])}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <dl className="card-stats max-md:grid-flow-row max-md:grid-cols-2 max-md:gap-y-4 [&>div]:flex [&>div]:flex-col [&>div>dt]:mb-auto max-md:[&>div:nth-child(odd)]:ps-0 max-md:[&>div:nth-child(odd)]:shadow-none border-t border-border pt-4">
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Had commits this week")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {a.activeShare === null ? "—" : `${Math.round(a.activeShare * 100)}%`}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">
              {tr("Stars to repos with no commits")}
            </dt>
            <dd className="num mt-auto pt-1 text-lg">{quietPct === null ? "—" : `${quietPct}%`}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Repos checked")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {tr("{measured} of {tracked}", { measured: a.known, tracked: a.tracked })}
            </dd>
          </div>
        </dl>
        {a.quietRisers.length > 0 ? (
          <div>
            <p className="label-mono text-muted-foreground">
              {tr("Gaining stars with no commits this week")}
            </p>
            <ol className="mt-2 space-y-1 text-sm">
              {a.quietRisers.map((t) => {
                const [owner, repo] = t.full_name.split("/");
                return (
                  <li key={t.full_name} className="flex min-w-0 items-baseline gap-2">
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
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {tr(
            "Commits are counted on each repo's main branch, by author date, in the 7 days before we last read its details. Repos we haven't read are left out. Omnivarus tracks repos that are getting attention, so most look alive; the quiet ones are the part worth a look. Stars with no commits can mean a finished tool, or attention running ahead of the work.",
          )}
        </p>
      </div>
    </div>
  );
}

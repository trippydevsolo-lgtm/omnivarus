import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { legalHead, LEGAL_COUNTRY, LEGAL_OPERATOR } from "@/components/legal";
import { INFO_A, InfoCard, InfoPage, InfoSection } from "@/components/info-page";
import { useT } from "@/i18n";
import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { REPO_URL } from "@/lib/open-source";

export const Route = createFileRoute("/about")({
  head: () =>
    legalHead(
      msg("About Omnivarus"),
      msg(
        "What Omnivarus is, who runs it and the rules it keeps: measured growth only, no paid placement, and every Call graded in public.",
      ),
    ),
  component: About,
});

const DOES = [
  {
    tab: msg("Radar"),
    title: msg("Read every hour"),
    body: msg(
      "Omnivarus reads each tracked GitHub repo every hour and works out its growth from its own readings. A growth number only shows once it has been measured; until then the page says Warming up.",
    ),
  },
  {
    tab: msg("Calls"),
    title: msg("Called in public, graded in public"),
    body: msg(
      "When a repo's Early Signal and confidence clear the bar, Omnivarus makes a Call: dated, signed and added to a record nobody can quietly edit. Seven days later it is graded a hit or a miss, and misses stay on the record next to hits.",
    ),
  },
  {
    tab: msg("Dossiers"),
    title: msg("The evidence behind every repo"),
    body: msg(
      "Each repo gets a dossier: its growth, the people behind it, how to get it running, its rivals and count-only safety checks. Every figure says where it came from and when it was read.",
    ),
  },
];

const RULES = [
  msg("No paid placement. Rankings, labels, Calls and badges can't be bought."),
  msg("Evidence first. No evidence found is not a finding, and a check that didn't run says so."),
  msg("No invented history. Our figures start at our first reading of a repo."),
  msg("Community boosts and votes never change a score, a label or a Call."),
  msg("Limits are written down. Docs lists what Omnivarus can't see or doesn't measure."),
];

function About() {
  const tr = useT();
  return (
    <InfoPage
      crumb={msg("About")}
      label={msg("About")}
      title={msg("About Omnivarus")}
      intro={msg(
        "Omnivarus finds open-source projects on GitHub while they are still small, from measured star growth, and shows the evidence behind every number.",
      )}
    >
      <InfoSection title={msg("What it does")}>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {DOES.map((d) => (
            <li key={d.title} className="flex">
              <InfoCard tab={tr(d.tab)} tone="signal" title={tr(d.title)} className="w-full">
                <p>{tr(d.body)}</p>
              </InfoCard>
            </li>
          ))}
        </ul>
      </InfoSection>

      <InfoSection title={msg("The rules it keeps")}>
        <InfoCard tab={tr("Rules")} className="max-w-3xl">
          <ol className="list-decimal space-y-2 ps-5 marker:font-mono marker:text-signal">
            {RULES.map((r) => (
              <li key={r}>{tr(r)}</li>
            ))}
          </ol>
        </InfoCard>
      </InfoSection>

      <InfoSection title={msg("Who runs it")}>
        <div className="grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2">
          <InfoCard tab={tr("Operator")} title={`${LEGAL_OPERATOR} · ${LEGAL_COUNTRY}`}>
            <p>
              {tr(
                "Omnivarus is run by one independent developer. It is not part of GitHub and is not paid by the projects it lists.",
              )}
            </p>
            <p>
              {tr(
                "It was called FirstBlip until 19 December 2026. Same address, same data and the same rules.",
              )}
            </p>
          </InfoCard>
          <InfoCard
            tab={tr("Open source")}
            title={tr("Built in the open")}
            foot={
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn-cut min-h-11">
                {tr("View on GitHub")}
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </a>
            }
          >
            <p>
              <Rich
                text={msg(
                  "The code is on GitHub. Bugs and ideas are welcome there, or on the <0>Roadmap</0>.",
                )}
                parts={[<Link to="/roadmap" className={INFO_A} />]}
              />
            </p>
          </InfoCard>
        </div>
      </InfoSection>

      <InfoSection title={msg("Read more")}>
        <ul className="grid max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["/docs", msg("Method & docs"), msg("How every number is worked out")],
              ["/changelog", msg("Changelog"), msg("What changed and when")],
              ["/pricing", msg("Pricing"), msg("What's free, and what isn't for sale")],
              ["/support", msg("Support & FAQ"), msg("Quick answers and how to reach us")],
            ] as const
          ).map(([to, label, hint]) => (
            <li key={to} className="flex">
              <Link to={to} className="card row-tap w-full p-5">
                <span className="font-bold text-foreground">{tr(label)}</span>
                <span className="mt-1 text-sm text-muted-foreground">{tr(hint)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </InfoSection>
    </InfoPage>
  );
}

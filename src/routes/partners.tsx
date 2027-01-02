import { createFileRoute, Link } from "@tanstack/react-router";

import { legalHead } from "@/components/legal";
import { INFO_A, InfoCard, InfoPage, InfoSection } from "@/components/info-page";
import { useT } from "@/i18n";
import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";

export const Route = createFileRoute("/partners")({
  head: () =>
    legalHead(
      msg("Sponsors, partners and investors"),
      msg(
        "How to sponsor Omnivarus, build on its data or talk about investing, and the one rule that never bends: money never changes a ranking, a label or a Call.",
      ),
    ),
  component: Partners,
});

const WAYS = [
  {
    tab: msg("Sponsors"),
    title: msg("Sponsor the project"),
    body: [
      msg("Sponsorship pays for the hourly readings, the safety checks and keeping the API free."),
      msg(
        "A sponsor is thanked on this page only, marked as a sponsor. Never on a repo, a ranking or a Call.",
      ),
    ],
  },
  {
    tab: msg("Partners"),
    title: msg("Build on the data"),
    body: [
      msg(
        "Tools, newsletters, funds and research teams that want Omnivarus readings in their own product, beyond what the free public API covers.",
      ),
      msg("Partners get the same numbers as everyone else, at the same time."),
    ],
  },
  {
    tab: msg("Investors"),
    title: msg("Talk about investing"),
    body: [
      msg(
        "Omnivarus is run by one independent developer in South Africa and is free to use today.",
      ),
      msg("If you'd like to talk about where it goes next, write to us."),
    ],
  },
];

function Partners() {
  const tr = useT();
  return (
    <InfoPage
      crumb={msg("Partners")}
      label={msg("Work with us")}
      title={msg("Sponsors, partners and investors")}
      intro={msg(
        "Ways to back Omnivarus or build on it. Every one of them keeps the same rule: money never changes what the radar shows.",
      )}
    >
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {WAYS.map((w) => (
          <li key={w.title} className="flex">
            <InfoCard
              level={2}
              tab={tr(w.tab)}
              tone="signal"
              className="w-full"
              title={tr(w.title)}
              foot={
                <Link to="/contact" search={{ topic: "partnership" }} className="btn-cut min-h-11">
                  {tr("Get in touch")}
                </Link>
              }
            >
              {w.body.map((b) => (
                <p key={b}>{tr(b)}</p>
              ))}
            </InfoCard>
          </li>
        ))}
      </ul>

      <InfoSection title={msg("The rule that never bends")}>
        <InfoCard tab={tr("Not for sale")} tone="warn" className="max-w-3xl">
          <p>
            {tr(
              "No sponsor, partner or investor can buy a place in a ranking, a Call, a label, a score or the Featured badge, or get a flag removed. No one sees a reading before it is public.",
            )}
          </p>
          <p>
            {tr("If a sponsor's own repo is tracked, it is read and graded like every other repo.")}
          </p>
        </InfoCard>
      </InfoSection>

      <InfoSection title={msg("Current sponsors")}>
        <InfoCard tab={tr("Sponsors")} className="max-w-3xl">
          <p>{tr("None yet. Sponsors will be listed here, with the date they started.")}</p>
        </InfoCard>
        <p className="mt-5 text-sm text-muted-foreground">
          <Rich
            text={msg(
              "Only need the data? The <0>Public API</0> is free, with no key. See also <1>Pricing</1>.",
            )}
            parts={[
              <Link to="/developers" className={INFO_A} />,
              <Link to="/pricing" className={INFO_A} />,
            ]}
          />
        </p>
      </InfoSection>
    </InfoPage>
  );
}

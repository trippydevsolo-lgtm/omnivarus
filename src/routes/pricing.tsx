import { createFileRoute, Link } from "@tanstack/react-router";

import { legalHead } from "@/components/legal";
import { INFO_A, InfoCard, InfoPage, InfoSection } from "@/components/info-page";
import { useT } from "@/i18n";
import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";

export const Route = createFileRoute("/pricing")({
  head: () =>
    legalHead(
      msg("Pricing"),
      msg(
        "Omnivarus is free: every page, the public API, badges and feeds. Nothing is for sale today.",
      ),
    ),
  component: Pricing,
});

const INCLUDED = [
  msg("Radar, Screener, Weekly movers, Sectors and Compare"),
  msg("Calls, the Call board, Results and the signed record"),
  msg("Repo dossiers with growth, people, code, rivals and safety checks"),
  msg("Builders, Rising and Builder moves"),
  msg("Post-quantum scanner and the Q-Day leaderboard"),
  msg("Watchlist with change alerts"),
  msg("Public API, CSV download, RSS feeds, badges and embeds"),
];

const NOT_FOR_SALE = [
  msg("A place in any ranking or list"),
  msg("A Call, or a better grade on one"),
  msg("A label, a score or the Featured badge"),
  msg("Removing a malware flag or a Needs review notice"),
];

function Pricing() {
  const tr = useT();
  return (
    <InfoPage
      crumb={msg("Pricing")}
      label={msg("Pricing")}
      title={msg("Free. All of it.")}
      intro={msg(
        "Every page, the public API, badges and feeds are free. You don't need an account to look around.",
      )}
    >
      <div className="grid max-w-5xl grid-cols-1 gap-3 md:grid-cols-2">
        <InfoCard
          level={2}
          tab={tr("Free")}
          tone="signal"
          title={<span className="num-display text-4xl">$0</span>}
          foot={
            <Link to="/screener" className="btn-cut min-h-11">
              {tr("Open the Screener")}
            </Link>
          }
        >
          <p className="font-bold text-foreground">{tr("Everything on Omnivarus today")}</p>
          <ul className="space-y-1.5">
            {INCLUDED.map((i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden="true" className="text-signal">
                  +
                </span>
                <span>{tr(i)}</span>
              </li>
            ))}
          </ul>
        </InfoCard>
        <InfoCard level={2} tab={tr("Paid plans")} title={tr("None today")}>
          <p>
            {tr(
              "Nothing is for sale on Omnivarus, and no page asks for card details. Paid tools may come later, most likely for deeper security checks.",
            )}
          </p>
          <p>
            {tr(
              "Before anything can be bought, this page will list its price, what it includes and the refund terms, and the Terms will be updated to match.",
            )}
          </p>
        </InfoCard>
      </div>

      <InfoSection
        title={msg("What money can never buy")}
        intro={msg("This holds for paid plans later too, and for sponsors and partners.")}
      >
        <InfoCard tab={tr("Not for sale")} tone="warn" className="max-w-3xl">
          <ul className="space-y-1.5">
            {NOT_FOR_SALE.map((i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden="true" className="text-warn">
                  ×
                </span>
                <span>{tr(i)}</span>
              </li>
            ))}
          </ul>
        </InfoCard>
        <p className="mt-5 text-sm text-muted-foreground">
          <Rich
            text={msg("Questions about pricing? See <0>Support</0> or <1>contact us</1>.")}
            parts={[
              <Link to="/support" className={INFO_A} />,
              <Link to="/contact" className={INFO_A} />,
            ]}
          />
        </p>
      </InfoSection>
    </InfoPage>
  );
}

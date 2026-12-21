import { Rich } from "@/i18n/rich";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LEGAL_COUNTRY, LEGAL_OPERATOR, LegalPage, legalHead } from "@/components/legal";
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

export const Route = createFileRoute("/terms")({
  head: () =>
    legalHead(
      msg("Terms of use"),
      msg("The terms for using Omnivarus, the open-source breakout radar."),
    ),
  component: Terms,
});

const A = "text-signal underline underline-offset-4";

function Terms() {
  return (
    <LegalPage
      title={msg("Terms of use")}
      intro={msg(
        "By using Omnivarus you agree to these terms. If you do not agree, please do not use the site.",
      )}
      sections={[
        {
          heading: msg("What Omnivarus is"),
          body: [
            msg(
              "Omnivarus is an independent project that reads public data about open-source repositories and shows measurements, scores and explanations based on it. It is in beta: features, scores and rules can change, and parts of the site can be unavailable at times.",
            ),
            msg(
              "Omnivarus is free to use today. Some features, such as the security and post-quantum tools, may become paid later. Nothing you use for free today will be charged for without you choosing to pay.",
            ),
          ],
        },
        {
          heading: msg("No advice, no audit"),
          body: [
            <Rich
              text={msg(
                "Everything on Omnivarus is information, not advice. Signals are not investment, hiring or technical advice, and scans are not security audits. The <0>Disclaimer</0> is part of these terms.",
              )}
              parts={[<Link to="/disclaimer" className={A} />]}
            />,
          ],
        },
        {
          heading: msg("Accounts"),
          body: [
            msg(
              "You can browse without an account. Signing in lets you sync your watchlist and followed builders, post in discussions, vote and start scans. You are responsible for what is done through your account.",
            ),
          ],
        },
        {
          heading: msg("Discussions and votes"),
          body: [
            msg(
              "What you post stays yours. By posting you allow Omnivarus to show it publicly on the site next to your display name and avatar.",
            ),
            msg(
              "Do not post spam, harassment, illegal content, malware, other people's private information, or anything you have no right to share. Do not try to manipulate votes or scores. Posts can be removed and accounts restricted when these rules are broken.",
            ),
          ],
        },
        {
          heading: msg("Fair use of the site"),
          body: [
            msg(
              "Do not overload the site, scrape it in bulk, try to get around its limits, or use it to attack other systems. The README badge may be embedded in your own repositories.",
            ),
          ],
        },
        {
          heading: msg("Other people's data and names"),
          body: [
            msg(
              "Repository data comes from the public GitHub API; mentions come from Hacker News; known vulnerabilities come from the OSV database; supply-chain grades come from OpenSSF Scorecard; AI and agent security evidence and identity and passkeys evidence come from GitHub dependency lists and READMEs. Repository names, avatars and trademarks belong to their owners. Omnivarus is not affiliated with or endorsed by GitHub or any project it lists.",
            ),
          ],
        },
        {
          heading: msg("No warranty"),
          body: [
            msg(
              "Omnivarus is provided as it is, without any promise that it is accurate, complete, available or fit for a particular purpose. To the extent the law allows, Omnivarus is not liable for losses that come from using the site or relying on what it shows.",
            ),
          ],
        },
        {
          heading: msg("Who runs Omnivarus and which law applies"),
          body: [
            interpolate(
              msg(
                "Omnivarus is run by {legalOperator}, in {legalCountry}. These terms are governed by the laws of the Republic of South Africa, and the South African courts deal with any dispute about them. If the law where you live gives you rights that an agreement can't take away, you keep those rights.",
              ),
              { legalOperator: LEGAL_OPERATOR, legalCountry: LEGAL_COUNTRY },
            ),
          ],
        },
        {
          heading: msg("Changes"),
          body: [
            <Rich
              text={msg(
                "These terms can change as the site grows. The date at the top shows the latest version. See also the <0>Privacy policy</0> and the <1>Cookie policy</1> .",
              )}
              parts={[<Link to="/privacy" className={A} />, <Link to="/cookies" className={A} />]}
            />,
          ],
        },
      ]}
    />
  );
}

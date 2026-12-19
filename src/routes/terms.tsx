import { createFileRoute, Link } from "@tanstack/react-router";

import { LEGAL_COUNTRY, LEGAL_OPERATOR, LegalPage, legalHead } from "@/components/legal";

export const Route = createFileRoute("/terms")({
  head: () =>
    legalHead("Terms of use", "The terms for using Omnivarus, the open-source breakout radar."),
  component: Terms,
});

const A = "text-signal underline underline-offset-4";

function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      intro="By using Omnivarus you agree to these terms. If you do not agree, please do not use the site."
      sections={[
        {
          heading: "What Omnivarus is",
          body: [
            "Omnivarus is an independent project that reads public data about open-source repositories and shows measurements, scores and explanations based on it. It is in beta: features, scores and rules can change, and parts of the site can be unavailable at times.",
            "Omnivarus is free to use today. Some features, such as the security and post-quantum tools, may become paid later. Nothing you use for free today will be charged for without you choosing to pay.",
          ],
        },
        {
          heading: "No advice, no audit",
          body: [
            <>
              Everything on Omnivarus is information, not advice. Signals are not investment, hiring
              or technical advice, and scans are not security audits. The{" "}
              <Link to="/disclaimer" className={A}>
                Disclaimer
              </Link>{" "}
              is part of these terms.
            </>,
          ],
        },
        {
          heading: "Accounts",
          body: [
            "You can browse without an account. Signing in lets you sync your watchlist and followed builders, post in discussions, vote and start scans. You are responsible for what is done through your account.",
          ],
        },
        {
          heading: "Discussions and votes",
          body: [
            "What you post stays yours. By posting you allow Omnivarus to show it publicly on the site next to your display name and avatar.",
            "Do not post spam, harassment, illegal content, malware, other people's private information, or anything you have no right to share. Do not try to manipulate votes or scores. Posts can be removed and accounts restricted when these rules are broken.",
          ],
        },
        {
          heading: "Fair use of the site",
          body: [
            "Do not overload the site, scrape it in bulk, try to get around its limits, or use it to attack other systems. The README badge may be embedded in your own repositories.",
          ],
        },
        {
          heading: "Other people's data and names",
          body: [
            "Repository data comes from the public GitHub API; mentions come from Hacker News; known vulnerabilities come from the OSV database; supply-chain grades come from OpenSSF Scorecard; AI and agent security evidence and identity and passkeys evidence come from GitHub dependency lists and READMEs. Repository names, avatars and trademarks belong to their owners. Omnivarus is not affiliated with or endorsed by GitHub or any project it lists.",
          ],
        },
        {
          heading: "No warranty",
          body: [
            "Omnivarus is provided as it is, without any promise that it is accurate, complete, available or fit for a particular purpose. To the extent the law allows, Omnivarus is not liable for losses that come from using the site or relying on what it shows.",
          ],
        },
        {
          heading: "Who runs Omnivarus and which law applies",
          body: [
            `Omnivarus is run by ${LEGAL_OPERATOR}, in ${LEGAL_COUNTRY}. These terms are governed by the laws of the Republic of South Africa, and the South African courts deal with any dispute about them. If the law where you live gives you rights that an agreement can't take away, you keep those rights.`,
          ],
        },
        {
          heading: "Changes",
          body: [
            <>
              These terms can change as the site grows. The date at the top shows the latest
              version. See also the{" "}
              <Link to="/privacy" className={A}>
                Privacy policy
              </Link>{" "}
              and the{" "}
              <Link to="/cookies" className={A}>
                Cookie policy
              </Link>
              .
            </>,
          ],
        },
      ]}
    />
  );
}

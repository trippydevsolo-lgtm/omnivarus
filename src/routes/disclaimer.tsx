import { createFileRoute, Link } from "@tanstack/react-router";

import { LegalPage, legalHead } from "@/components/legal";

export const Route = createFileRoute("/disclaimer")({
  head: () =>
    legalHead(
      "Disclaimer",
      "FirstBlip's signals are not advice, its scans are not security audits, and it is not affiliated with GitHub.",
    ),
  component: Disclaimer,
});

const A = "text-signal underline underline-offset-4";

function Disclaimer() {
  return (
    <LegalPage
      title="Disclaimer"
      intro="FirstBlip measures public activity around open-source code. Please read what that does and does not mean."
      sections={[
        {
          heading: "Signals are not advice",
          body: [
            "Momentum, velocity, signal labels, the Early Signal score, calls on the Called it page, rising builders and builder moves are statistical readings of public data. They are not investment, financial, hiring, legal or technical advice, and not a recommendation to use, buy, fund or depend on any project.",
            <>
              Scores can be wrong. Values marked ≈ are estimates, new repositories have little
              history, and stars can be gamed. The{" "}
              <Link to="/docs" className={A}>
                Method page
              </Link>{" "}
              shows the rules, and the{" "}
              <Link to="/calls" className={A}>
                track record
              </Link>{" "}
              shows misses as well as hits. Past hits do not predict future ones.
            </>,
          ],
        },
        {
          heading: "Scans are not security audits",
          body: [
            "The post-quantum scanner and the Q-Day leaderboard give a first-pass reading. They look for algorithm names in public code and dependency lists, and check public vulnerability databases. They do not review how cryptography is used, and they can miss problems or flag things that are fine.",
            "A good score does not mean a project is secure, and a poor score does not mean it is unsafe. Do not rely on a scan for security or compliance decisions; get a qualified review.",
            "Dates on the Q-Day clock come from public NIST documents, including a draft that can change. Nobody knows when Q-Day will be.",
          ],
        },
        {
          heading: "Not affiliated with GitHub",
          body: [
            "FirstBlip is an independent project. It is not affiliated with, sponsored by or endorsed by GitHub, Hacker News, NIST, or any repository, builder or organisation it lists. Repository data comes from the public GitHub API. Names, logos and profile pictures belong to their owners.",
          ],
        },
        {
          heading: "Community content",
          body: [
            "Discussion posts and community votes are the opinions of the people who made them, not of FirstBlip.",
          ],
        },
      ]}
    />
  );
}

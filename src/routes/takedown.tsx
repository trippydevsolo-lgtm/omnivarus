import { Rich } from "@/i18n/rich";
import { docsTo } from "@/lib/docs-topics";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LEGAL_EMAIL, LegalPage, legalHead } from "@/components/legal";
import { msg } from "@/i18n/messages";

export const Route = createFileRoute("/takedown")({
  head: () =>
    legalHead(
      msg("Takedown and corrections"),
      msg(
        "How repo owners and anyone named on Omnivarus can ask for a correction, a removal or a copyright takedown.",
      ),
    ),
  component: Takedown,
});

const A = "text-signal underline underline-offset-4";

function Takedown() {
  return (
    <LegalPage
      title={msg("Takedown and corrections")}
      updated="18 December 2026"
      intro={msg(
        "Omnivarus shows public GitHub metadata and its own readings. If something about you or your project is wrong, or should not be here, this is how to ask.",
      )}
      sections={[
        {
          heading: msg("What Omnivarus holds"),
          body: [
            msg(
              "Omnivarus does not host anyone's source code. For each public repository it stores metadata from the GitHub API (name, description, topics, stars, forks, language, license, contributors), its own star and fork readings, scan grades and calls. Community posts are written by signed-in members.",
            ),
          ],
        },
        {
          heading: msg("Ask for a correction"),
          body: [
            msg(
              "If a description, sector, label, scan grade or malware flag looks wrong, email us with the repository link and what is wrong. Owners can also ask for their repository to be rechecked.",
            ),
            <Rich
              text={msg(
                "Malware flags and Needs review notices are never removed for payment or on request alone. A flag is cleared when a recheck no longer matches, or when the rule that matched was wrong; the <0>Method page</0> says what each check looks at.",
              )}
              parts={[<Link {...docsTo("malware-guard")} className={A} />]}
            />,
          ],
        },
        {
          heading: msg("Ask to be removed"),
          body: [
            msg(
              "Owners of a public repository can ask us to stop listing it. We then exclude it from sweeps, lists and rankings and delete its stored readings. Making a repository private on GitHub removes it automatically at the next hourly check.",
            ),
            msg(
              "Builders can ask us to remove their profile page. Their public GitHub data may still appear on repositories they contribute to, because it is part of those repositories' public record.",
            ),
          ],
        },
        {
          heading: msg("Community posts"),
          body: [
            msg(
              "To report a post that breaks the rules, or one that names you, email us with a link to the room. We may remove posts, close threads or block accounts. You can delete your own posts at any time.",
            ),
          ],
        },
        {
          heading: "Copyright (DMCA) notices",
          body: [
            msg(
              "If you believe content on Omnivarus infringes your copyright, send a notice that includes: the work you own, the exact page on Omnivarus, your contact details, a statement that you believe in good faith the use is not authorised, and a statement that your notice is accurate and that you own the rights or act for the owner, with your physical or electronic signature.",
            ),
            <Rich
              text={msg(
                "Code hosted on GitHub has to be taken down at GitHub; see <0>GitHub's DMCA policy</0> . Once GitHub removes a repository, Omnivarus drops it at the next check.",
              )}
              parts={[
                <a
                  href="https://docs.github.com/en/site-policy/content-removal-policies/dmca-takedown-policy"
                  className={A}
                  rel="noreferrer"
                  target="_blank"
                />,
              ]}
            />,
          ],
        },
        {
          heading: msg("How to send a request"),
          body: [
            <>
              <Rich
                text={msg(
                  "Use the <0>Contact form</0> with Correction or takedown picked, or email <1>{email}</1>. Include the page link and what you want changed; you'll see a thank-you as soon as the form is sent. If a malware flag on your repo looks wrong, you can also press Report or appeal on its dossier and pick This flag looks wrong. We may ask you to prove you own the repository or account, for example by adding a short note to it. Security problems go to the address in our security policy, not this page.",
                )}
                vars={{ email: LEGAL_EMAIL }}
                parts={[
                  <Link to="/contact" search={{ topic: "correction" }} className={A} />,
                  <a
                    href={`mailto:${LEGAL_EMAIL}?subject=Omnivarus%20takedown%20or%20correction`}
                    className={A}
                  />,
                ]}
              />
            </>,
          ],
        },
      ]}
    />
  );
}

import { Rich } from "@/i18n/rich";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LegalPage, legalHead } from "@/components/legal";
import { msg } from "@/i18n/messages";

export const Route = createFileRoute("/cookies")({
  head: () =>
    legalHead(
      msg("Cookie policy"),
      msg("The two cookies Omnivarus uses, and what the site keeps in your browser's storage."),
    ),
  component: Cookies,
});

function Cookies() {
  return (
    <LegalPage
      title={msg("Cookie policy")}
      intro={msg(
        "Omnivarus sets no advertising or tracking cookies. This is everything it keeps in your browser.",
      )}
      sections={[
        {
          heading: msg("The two cookies"),
          body: [
            msg(
              "Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.",
            ),
            msg(
              "If you pick a language in the header, Omnivarus sets a cookie called omv_lang holding only that choice, such as fr, so every page arrives in your language. It is set only when you pick one, holds nothing else, lasts a year and is removed when you pick English again or clear your browser's site data. If you choose More languages, the page opens through Google Translate, and Google's own terms and cookies apply there.",
            ),
          ],
        },
        {
          heading: msg("Browser storage"),
          body: [
            msg(
              "Your watchlist and followed builders are kept in your browser's storage while you are signed out, so they work without an account. When you sign in they move to your account.",
            ),
            msg(
              "When you sign in, the sign-in itself is kept in your browser's storage so you stay signed in. Signing out removes it.",
            ),
            msg(
              "Three more things stay in your browser only and are never sent to Omnivarus: the last 10 dossiers you opened (Recently viewed), up to 4 repos in the compare tray, and the numbers your watchlist showed when you last pressed Mark all seen. Each has a Clear or Mark all seen button, and clearing your browser's site data removes them all.",
            ),
            msg(
              "Screener views you press Save view on are kept in your browser only (firstblip:screener-views), up to 12, and are never sent to Omnivarus. Each has a remove button, and clearing your browser's site data removes them all.",
            ),
            msg(
              "If you answer I'm 18 or older on the adult-content notice, that answer is kept in your browser only (firstblip:adult-ok) so the notice doesn't ask again. It isn't age verification and is never sent to Omnivarus; clearing your browser's site data removes it.",
            ),
            msg(
              "If you hide the machine-translation note that shows in other languages, the languages you hid it for are kept in your browser only (omv_mt_note_hidden) and are never sent to Omnivarus. Clearing your browser's site data brings the note back.",
            ),
            msg(
              "When you press Got it on the first-visit cookie notice, the date is kept so the notice doesn't show again. Clearing your browser's site data brings it back.",
            ),
          ],
        },
        {
          heading: msg("Visit statistics"),
          body: [msg("Our visit statistics use no cookies and store nothing on your device.")],
        },
        {
          heading: msg("Live updates"),
          body: [
            msg(
              "While a page is open, your browser keeps a websocket connection to our database host so new readings, votes and posts show up without reloading. It sets no cookie and sends nothing about you: the messages on it only say that something changed, and your browser then loads the new numbers as usual. It closes two minutes after you switch away from the tab.",
            ),
          ],
        },
        {
          heading: msg("Other services"),
          body: [
            msg(
              "If you sign in with Google, Google's own sign-in pages may set Google's cookies; if you sign in with GitHub, the WorkOS and GitHub sign-in pages may set their own. Fonts are served from Omnivarus itself. Profile pictures are loaded from GitHub, and the home page's Build with us section asks GitHub for the Omnivarus repo's star count and contributor list; those requests are made by your browser to GitHub.",
            ),
            <Rich
              text={msg("More detail is in the <0>Privacy policy</0>.")}
              parts={[<Link to="/privacy" className="text-signal underline underline-offset-4" />]}
            />,
          ],
        },
      ]}
    />
  );
}

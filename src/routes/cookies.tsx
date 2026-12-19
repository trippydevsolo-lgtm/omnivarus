import { createFileRoute, Link } from "@tanstack/react-router";

import { LegalPage, legalHead } from "@/components/legal";

export const Route = createFileRoute("/cookies")({
  head: () =>
    legalHead(
      "Cookie policy",
      "The one cookie Omnivarus's hosting sets, and what the site keeps in your browser's storage.",
    ),
  component: Cookies,
});

function Cookies() {
  return (
    <LegalPage
      title="Cookie policy"
      intro="Omnivarus sets no advertising or tracking cookies. This is everything it keeps in your browser."
      sections={[
        {
          heading: "The one cookie",
          body: [
            "Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.",
          ],
        },
        {
          heading: "Browser storage",
          body: [
            "Your watchlist and followed builders are kept in your browser's storage while you are signed out, so they work without an account. When you sign in they move to your account.",
            "When you sign in, the sign-in itself is kept in your browser's storage so you stay signed in. Signing out removes it.",
            "Three more things stay in your browser only and are never sent to Omnivarus: the last 10 dossiers you opened (Recently viewed), up to 4 repos in the compare tray, and the numbers your watchlist showed when you last pressed Mark all seen. Each has a Clear or Mark all seen button, and clearing your browser's site data removes them all.",
            "When you press Got it on the first-visit cookie notice, the date is kept so the notice doesn't show again. Clearing your browser's site data brings it back.",
          ],
        },
        {
          heading: "Visit statistics",
          body: ["Our visit statistics use no cookies and store nothing on your device."],
        },
        {
          heading: "Live updates",
          body: [
            "While a page is open, your browser keeps a websocket connection to our database host so new readings, votes and posts show up without reloading. It sets no cookie and sends nothing about you: the messages on it only say that something changed, and your browser then loads the new numbers as usual. It closes two minutes after you switch away from the tab.",
          ],
        },
        {
          heading: "Other services",
          body: [
            "If you sign in with Google, Google's own sign-in pages may set Google's cookies. Fonts are served from Omnivarus itself. Profile pictures are loaded from GitHub, and the home page's Build with us section asks GitHub for the Omnivarus repo's star count and contributor list; those requests are made by your browser to GitHub.",
            <>
              More detail is in the{" "}
              <Link to="/privacy" className="text-signal underline underline-offset-4">
                Privacy policy
              </Link>
              .
            </>,
          ],
        },
      ]}
    />
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";

import { LegalPage, legalHead } from "@/components/legal";

export const Route = createFileRoute("/cookies")({
  head: () =>
    legalHead(
      "Cookie policy",
      "The one cookie FirstBlip's hosting sets, and what the site keeps in your browser's storage.",
    ),
  component: Cookies,
});

function Cookies() {
  return (
    <LegalPage
      title="Cookie policy"
      intro="FirstBlip sets no advertising or tracking cookies. This is everything it keeps in your browser."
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
            "Three more things stay in your browser only and are never sent to FirstBlip: the last 10 dossiers you opened (Recently viewed), up to 4 repos in the compare tray, and the numbers your watchlist showed when you last pressed Mark all seen. Each has a Clear or Mark all seen button, and clearing your browser's site data removes them all.",
          ],
        },
        {
          heading: "Visit statistics",
          body: ["Our visit statistics use no cookies and store nothing on your device."],
        },
        {
          heading: "Other services",
          body: [
            "If you sign in with Google, Google's own sign-in pages may set Google's cookies. Fonts are served from FirstBlip itself. Profile pictures are loaded from GitHub; that request is made by your browser to GitHub.",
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

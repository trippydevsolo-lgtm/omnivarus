import { Rich } from "@/i18n/rich";
import { createFileRoute, Link } from "@tanstack/react-router";

import { LEGAL_COUNTRY, LEGAL_OPERATOR, LegalPage, legalHead } from "@/components/legal";
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

export const Route = createFileRoute("/privacy")({
  head: () =>
    legalHead(
      msg("Privacy policy"),
      msg("What Omnivarus collects, what it stores on your device and who else receives data."),
    ),
  component: Privacy,
});

const A = "text-signal underline underline-offset-4";

function Privacy() {
  return (
    <LegalPage
      title={msg("Privacy policy")}
      intro={msg(
        "Omnivarus can be browsed without an account. This page says what is collected when you visit, and what is stored when you sign in.",
      )}
      sections={[
        {
          heading: msg("Who is responsible for your data"),
          body: [
            interpolate(
              msg(
                "Omnivarus is run by {legalOperator}, in {legalCountry}, who decides how the personal information described here is used. That makes {legalOperator} the responsible party under South Africa's Protection of Personal Information Act (POPIA).",
              ),
              { legalOperator: LEGAL_OPERATOR, legalCountry: LEGAL_COUNTRY },
            ),
          ],
        },
        {
          heading: msg("If you only browse"),
          body: [
            msg(
              "No account is needed. Your watchlist and the builders you follow are saved in your own browser's storage, on your device, and are not sent to us until you sign in.",
            ),
          ],
        },
        {
          heading: msg("If you sign in"),
          body: [
            msg(
              "You can sign in with Google or GitHub. We receive your email address and display name, and from Google also your profile picture, and store them with your account. Your sign-in is kept in your browser's storage so you stay signed in.",
            ),
            'With an account we also store your watchlist, the builders you follow, your votes and your discussion posts. Posts are public and shown with the name and picture from your sign-in provider (or "Member" plus a short code if it has no name). Your email address is never shown or used as a name.',
            msg(
              "Public totals: the Screener shows how many signed-in members have a repository on their watchlist, and how many community signals it got in the last 7 days. These are totals only; nobody can see who watched or voted. A watchlist saved on your device while signed out is never counted.",
            ),
            msg(
              "Repositories you scan, and their scan results, are stored and shown publicly. They are not linked to your name.",
            ),
            msg(
              "Omnivarus tracks public GitHub repositories only. A repository GitHub marks private is never stored or shown, and one that turns private is removed with its readings at the next hourly check.",
            ),
          ],
        },
        {
          heading: msg("Visit statistics"),
          body: [
            msg(
              "We use Lovable's built-in analytics. It uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify visitors.",
            ),
            <Rich
              text={msg(
                "Lovable collects this data for us. <0>Lovable's privacy policy</0> explains how it handles it.",
              )}
              parts={[
                <a
                  href="https://lovable.dev/privacy"
                  target="_blank"
                  rel="noreferrer"
                  className={A}
                />,
              ]}
            />,
            msg(
              "It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. Detailed data is kept for 90 days and daily summaries for a year.",
            ),
            msg(
              "We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.",
            ),
          ],
        },
        {
          heading: msg("Others who receive data"),
          body: [
            msg(
              "Hosting and database: the site, accounts and stored data run on Lovable's hosting and backend.",
            ),
            msg(
              "Google: if you sign in with Google, Google handles that sign-in. The site's fonts are served from Omnivarus itself, so no request goes to Google for them.",
            ),
            msg(
              "GitHub and WorkOS: if you sign in with GitHub, the sign-in runs through WorkOS (WorkOS, Inc., United States), which asks GitHub who you are and passes your email address and display name on to us. Right after a GitHub sign-in our server asks WorkOS for that name and stores it where only the server can read or change it; it is used as the name on your discussion posts, unless you also sign in with Google, whose name comes first. We get no picture from a GitHub sign-in, and if WorkOS has no name for you, you show as Member plus a short code. GitHub and WorkOS each handle that sign-in under their own policies.",
            ),
            msg(
              "GitHub: profile pictures of repositories and builders, and the home page's star count and contributor list for the Omnivarus repo, are loaded from GitHub, so your browser contacts GitHub, which sees your IP address and browser details. On the Called it page, pressing Check it now makes your browser download that day's Calls fingerprint file from GitHub (raw.githubusercontent.com); nothing is sent to GitHub until you press it. Links to GitHub, Gitpod and other sites take you to services with their own policies.",
            ),
            msg(
              'Worth a Tap: the "Listed on Worth a Tap" badge in the footer is loaded from worthatap.com, so your browser contacts Worth a Tap, which sees your IP address and browser details. Clicking it takes you to their site, under their own policy.',
            ),
            msg(
              "Sentry: when a page or our server hits an error, a report goes to Sentry (Functional Software, Inc., United States) so we can fix it. It holds the error message, where in our code it happened, the page path without any query string, and your browser type. We tell Sentry not to store your IP address, and we send no account id, email, cookies, form contents or recordings of your visit. Email addresses and access tokens are blanked out of error text before it leaves. Sentry also checks every five minutes that omnivarus.dev is up; that check involves no visitor data. The hourly jobs send Sentry one cron check-in with the job status only, and no visitor data. The public Status page shows only counts from Sentry: uptime and errors per day.",
            ),
            msg(
              "Resend: when you use the Contact form, your name, email address, topic and message are sent by email through Resend (Resend, Inc., United States) to our inbox, so we can reply. We do not store the message on our servers; it stays in that inbox until we delete it. Mail you send to an @omnivarus.dev address (such as privacy@, legal@ or security@) is received by Resend and a copy is forwarded to that same inbox; Resend keeps the received message until we delete it. Ask us any time to delete a message you sent. When you report a repo or appeal a flag, the report is stored with your account so an admin can review it, and Resend emails our inbox the repo name and your reason only, without your name or email.",
            ),
            msg(
              "Discord: our server posts Calls and Call grades to the #call-alerts channel and new Breakouts to the #breakouts-alerts channel of the Omnivarus Discord. These posts hold public repository data only, never anything about visitors. Joining or reading our Discord happens on Discord, under its own policy.",
            ),
            msg(
              "Google Drive: once a week our server saves a backup of the long-term history (daily star counts, Early Signal history, Calls and sector history) to a private Google Drive folder that belongs to the owner. These files hold public repository figures only: no account, email, watchlist, vote or message data.",
            ),
            msg(
              "Repository data, Hacker News mentions and vulnerability lookups are fetched by our servers, not by your browser.",
            ),
            msg(
              "Translate on a dossier or a discussion post: where your browser supports it, the text is translated on your device and sent nowhere. Otherwise the button shows a link to Google Translate; if you open it, the description text in that link is sent to Google under Google's terms. Nothing is sent unless you open the link.",
            ),
            msg("We do not sell your data and we show no advertising."),
          ],
        },
        {
          heading: msg("Your choices"),
          body: [
            msg(
              "You can delete your own posts, remove your votes, and clear your watchlist and followed builders at any time. You can export your watchlist and followed builders to a file from the Watchlist page; the file is made in your browser and not sent to us. Signed in, you can download a copy of everything we store for your account as one JSON file from your Profile page; it is made when you ask, only for your own account, and we keep no copy. Signing out removes the sign-in from your browser. You can ask for your account and its data to be deleted by writing to the address under Contact below.",
            ),
            <Rich
              text={msg("Cookies and browser storage are listed in the <0>Cookie policy</0>.")}
              parts={[<Link to="/cookies" className={A} />]}
            />,
          ],
        },
        {
          heading: msg("Changes"),
          body: [
            msg(
              "This policy changes when the site does, for example when new sign-in methods are added. The date at the top shows the latest version.",
            ),
          ],
        },
      ]}
    />
  );
}

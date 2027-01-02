// The Docs pages: /docs (Start here) and one sub-page per topic at /docs/<topic>. The section
// text lives here; which topic holds which section lives in src/lib/docs-topics.ts.
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useState } from "react";

import { Fold, OpenAll } from "@/components/fold";
import { Breadcrumbs, PageHeader } from "@/components/kit";
import { NextCard, PageTabs } from "@/components/page-tabs";
import { DOCS_TOPICS, docsTo, docsTopicOf, docsTopicTo, type DocsTopic } from "@/lib/docs-topics";
import { searchDocs } from "@/lib/docs-search";
import { hashId } from "@/lib/fold";
import { FAQ } from "@/lib/help";
import { msg } from "@/i18n/messages";
import { useT } from "@/i18n";

// Section ids are stable anchors: quick links across the app and info pop-ups point at them. Add ids, never rename one.
const SECTIONS: {
  id: string;
  title: string;
  body: string[];
  formula?: string;
  faq?: [string, string][];
  sources?: { label: string; url: string }[];
}[] = [
  {
    id: "name",
    title: msg("Formerly FirstBlip"),
    body: [
      msg(
        "Omnivarus, the intelligence behind what's next, was called FirstBlip until 19 December 2026. Only the name changed: the same site, the same data, the same rules. Since 19 December 2026 the site's main address is omnivarus.dev; the old address, repo-radar-discovery.lovable.app, still works and shows the same site, so old links and badges keep working. Calls, hit rates, watchlists and follows made under the old name all carry over, and nothing was reset.",
      ),
      msg(
        "The open-source repository moved to github.com/trippydevsolo-lgtm/omnivarus. GitHub forwards the old repo-radar-discovery link. The name has had only quick searches, not a formal trademark clearance; that check is planned before launch.",
      ),
    ],
  },
  {
    id: "page-layout",
    title: msg("How pages are laid out"),
    body: [
      msg(
        "Pages follow one outline: what the page is for and a How this works link, then the main action or filters, then the main list, with extra detail folded below. Folded sections open with a tap, and a link to one (from a pop-up, the dossier menu or a quick answer) opens it for you. Open all sections opens every fold on the page at once.",
      ),
      msg(
        "Long lists come in pages instead of one endless scroll: the Screener and Builders show 25 per page, the Q-Day leaderboard 25 per page, and the scanner's latest reports 12 per page. Each page has its own address, so a shared link opens the same page. The Builder graph lists show the top 10 first with Show all, and each row shows its first six links with +N more.",
      ),
      msg(
        "Long pages with several parts are split into tabs, each its own page with its own address: Called it, these Docs, every repo dossier, Builders, the Changelog, the Roadmap and Community. The tab strip stays at the top as you scroll. Old links to a section of one of these pages forward to the tab that now holds it.",
      ),
      msg(
        "On a dossier the summary comes first (verdict and the at-a-glance strip), with Signal below it on the Overview tab; Trust & security, People & risk, Code, Rivals and Community are tabs of their own and load only when you open them, which keeps the page fast on phones. The Roadmap shows one phase at a time as tabs, opening on the current phase. The changelog can be searched, filtered by topic and by date (last 7 or 30 days, a month or dates you pick), sorted newest, oldest or busiest days first, and paged 20 changes at a time. On phones the footer folds into Explore, Learn and Legal. Nothing was removed from any list: folding and pages only change how much shows at once.",
      ),
      msg(
        "Rows in a list are tappable end to end: on Builders, Called it, the Builder graph and the Q-Day leaderboard, tapping anywhere on a row opens it, while the Follow button and any second link in the row still do their own thing. Every page lines up with the same left and right edges as the header; reading pages such as the Q-Day clock, the changelog and the legal pages keep a narrower text column inside those edges. A dossier shows each tag once, so a Rust repo in the Rust sector reads Rust instead of Rust Rust.",
      ),
      msg(
        "What this does not do: your browser's find only searches the page you are on, so on a page split into tabs it will not find text on another tab (the Docs contents list every section on every Docs page). Within a page, find searches folded text only in Chrome and Edge; use Open all sections first if find misses something.",
      ),
    ],
  },
  {
    id: "data-source",
    title: msg("Data source"),
    body: [
      msg(
        "All repository data comes from the official GitHub API. Each sweep searches a batch of the 28 sectors, alternating between fresh launches (created within the last year, over 250 stars) and established projects (over 2,000 stars, pushed within 30 days).",
      ),
      msg(
        "A repository found outside the sector sweeps is placed in a sector by its topics first, then by its language when that language has one clear home (C++ to Systems, Swift and Kotlin to Mobile, HTML and CSS to Frontend, Shell to DevOps). JavaScript, Java and C# repositories with no matching topic stay Uncatalogued rather than being guessed.",
      ),
      msg(
        "The Rust, Go, Python, TypeScript and Systems (C) sweeps search by language, so the language only says where a repo was found. A new repo they find goes to the sector its topics name, such as AI & Agents for an MCP server written in Go, and stays in the language sector only when no topic fits. Broad topics such as react, android, docker, security or database only count when another topic backs them up, so a JavaScript runtime tagged react or a password manager tagged docker stays put. A repo keeps the sector it was first stored with.",
      ),
      msg(
        "The Lean sweep for Formal Methods asks for more, because GitHub sometimes counts a repo as Lean when it mostly does something else. A Lean repo only lands in Formal Methods when its topics, name or description mention proofs, theorems, verification, maths or a proof tool, or when it has no topics at all. A Lean repo whose topics point elsewhere with none of those words is left unsorted instead of being guessed.",
      ),
      msg(
        "This is a broad discovery catalogue, not every repository on GitHub. Signed-in members can add any other public repository by opening its dossier and pressing Add; signed-out visitors see a Sign in to add page instead. Each account can add up to 20 new repos an hour, counting repos first added by a Q-Day scan. Stored data stays available if GitHub is slow or unreachable.",
      ),
      msg(
        "The home page reuses a completed public catalogue result for up to 90 seconds between visits. Its trend lines are loaded together, and its radar backdrop is drawn in code, so there is no opening image to download. These loading optimisations do not change rankings, signals or reading times, and do not guarantee a particular load time on every connection.",
      ),
      msg(
        "Only public repositories are tracked. A repository GitHub marks private is skipped by every sweep, by discovery and when a page is opened by name, and a tracked repository that turns private is removed with its readings, snapshots, scans and calls at the next hourly check.",
      ),
    ],
  },
  {
    id: "snapshots",
    title: msg("Snapshots"),
    body: [
      msg(
        "GitHub only reports a repository's current star count, not when each star happened. Omnivarus therefore records its own snapshot of stars and forks every time a repository is refreshed, at most once per 10 minutes. Hourly readings are kept for 30 days. One reading per repo per day, the last one of each UTC day, is kept long term; the site doesn't show those older daily readings yet.",
      ),
      msg(
        "The star chart on each dossier draws only these stored snapshots. Hover, tap or use the arrow keys to read one: its time, star count, change since the window began and change since the previous reading. Ranges longer than the readings so far are marked with a dot and the untracked stretch is hatched, never filled in.",
      ),
      msg(
        "A repo with a Call on the public record gets a marker on its chart at the moment of the Call, a dashed line at the +10% bar its 7-day grade needs, and, once graded, a second marker with the result. The marker uses the Call's stored time and star count, so it can't be moved after the fact.",
      ),
      msg(
        "Under the chart, a growth phase line reads the daily gains from these snapshots: a day's level is its highest reading and its gain is that minus the day before. Only full UTC days count, today is left out, and a missing day ends the run, so no gain is ever filled in. Spike: the latest day is at least 3 times the median of the 7 days before it. Second wind: the gain rose two days running to at least 1.5 times a low point that had cooled to 60% of the peak before it. Cooling: the gain fell on at least 4 of the last 5 days and the median of the last 3 days is at most 60% of the 3 before, so one blip day doesn't end it. Steady: the last 7 days all sit within 35% of their median.",
      ),
      msg(
        "The line needs at least 5 full days in a row and a day of 10 or more stars; otherwise it says why it shows no phase. It describes past readings only. It is not a forecast, never feeds a score, Early Signal, a Call, Breakout or a flag.",
      ),
    ],
  },
  {
    id: "backups",
    title: msg("Backups"),
    body: [
      msg(
        "Once a week, on Sunday shortly after 03:00 UTC, our server saves a copy of the long-term history to a private Google Drive folder that belongs to the owner: the daily star counts, the daily Early Signal history, the last 44 days of Early Signal scores, every Call and its grades, the sector history and the daily evidence history. Hourly star readings are left out. Each table is one compressed CSV file, split into several once it passes 50,000 rows, in a dated folder with a list of the files, sizes and row counts.",
      ),
      msg("Since 1 Jan 2027 the copy also holds the daily Rising builders history."),
      msg(
        "A copy holds finished UTC days only, because the current day is still changing; that day goes in the next copy. Before a copy counts as finished, the rows in the files are checked against the database, and a copy that differs stops the run. The 8 newest copies are kept, and the first copy of each month is kept for good; older ones are moved to the Drive bin, which Google empties after 30 days. Only folders the backup made are ever touched.",
      ),
      msg(
        "What it is not: it is not a live mirror, so up to a week of history can be missing from the newest copy, and nothing restores from it automatically. The copies hold public repository figures only: no account, email, watchlist, vote or message data. No page or public address can start the backup or read the files.",
      ),
    ],
  },
  {
    id: "movers",
    title: msg("Weekly movers"),
    body: [
      msg(
        "omnivarus.dev/movers ranks tracked repos by real stars gained in the last 7 days, worked out from Omnivarus's own snapshots: the current count compared with the reading from a week ago. Only repos whose 7-day window is measured count; a repo tracked for less than a week is left out rather than estimated. Each row shows the count a week ago, the count now, the gain and the percentage, and a Called #n tag when the repo has a Call. Sort by stars gained (the default) or by % growth, highest or lowest first; % growth favours small repos, where a few stars is a big jump. The list runs 25 a page with a jump-to-page box.",
      ),
      msg(
        "It shows what gained stars, not why, and it isn't a quality ranking: big, already-popular repos gain the most raw stars, and a repo that bought or farmed stars can show up until the malware guard flags it. Flagged and adult-content repos are always left out, community boosts and watches never count, and the list changes nothing about any score, label or Call.",
      ),
    ],
  },
  {
    id: "sectors",
    title: msg("Sectors page"),
    body: [
      msg(
        "omnivarus.dev/sectors shows every sector in three views. Heat is a heatmap: each sector is a tile sized by how many repos it tracks and coloured by the median measured growth of its repos over 1 hour, 24 hours or 7 days. Table lists each sector's measured growth, stars gained, signal counts and launches, to search, sort, compare and download. Chart shows sector history as lines over time, then one bar per sector for today. The home page shows the top six sectors as tiles, with a link to the full page.",
      ),
      msg(
        "Sector history is kept as one row per sector per UTC day. Stars gained and median daily growth are measured: each repo's last stored star reading of the day against its last reading the day before, so a repo with no reading on both days isn't counted, and lost stars don't cancel gains. Days from 15 Dec 2026, the day after stored readings began, up to the first daily recording were filled in later from those readings, with repos grouped by the sector they're in today, so a repo that moved sector counts in its new one for the whole chart. Median momentum and the share climbing or breaking out were never saved before recording began, so they start from the first day read within six hours of its close and are never worked out backwards. A missing day is a gap in the line, never drawn in. Pick up to 4 sectors to compare; without a pick, the chart shows the 4 that gained the most stars over the last 7 days.",
      ),
      msg(
        "Sectors are ranked by median momentum, the typical repo rather than the loudest, so one breakout can't carry a sector. A sector with many new repos still warming up can rank low because their momentum counts as 0 until measured. Flagged and adult-content repos are left out of every count, the readings refresh every two minutes at most, and the page changes nothing about any score, label or Call. A sector with no tracked repos yet isn't ranked.",
      ),
    ],
  },
  {
    id: "velocity",
    title: "Velocity %",
    body: [
      msg(
        "Velocity over a window compares today's star count with the most recent snapshot taken at least that long ago (55 minutes for the 1-hour window, 23½ hours for 24 hours, 6 days 23 hours for 7 days, so an hourly reading a second early still counts). A snapshot more than 3 hours, 30 hours or 8 days old is too stale to count, and the window shows as an estimate.",
      ),
      msg(
        "Until such a snapshot exists, a ≈ prefix marks an estimate from the lifetime star rate (window hours ÷ repository age). It is not observed growth, and no fake history is ever created. A repo with zero stars gets no estimate at all: its windows show warming up and its momentum counts as 0 until it gets a star or a real reading. The measured value replaces it automatically.",
      ),
    ],
    formula: "velocity_w = (stars_now − stars_snapshot(≤ t−w)) / stars_snapshot(≤ t−w) × 100",
  },
  {
    id: "momentum",
    title: msg("Momentum score"),
    body: [
      msg(
        "A weighted blend that rewards acceleration: short windows carry more weight so breakouts surface early. Only measured windows count: a window that is still an ≈ estimate adds 0. Each window adds at most +100% (doubling), so one huge jump can't swamp the ranking; the growth figure itself is shown uncapped. Momentum is not a percentage and not an investment recommendation.",
      ),
    ],
    formula:
      "momentum = 3·min(v_1h, 100) + 1.5·min(v_24h, 100) + 0.5·min(v_7d, 100), measured windows only",
  },
  {
    id: "labels",
    title: msg("Signal labels"),
    body: [
      msg(
        "BREAKOUT: the measured velocity windows alone add up to 25 or more; windows that are still ≈ estimates count for nothing here, so a high score resting on estimates is Climbing at most. CLIMBING: momentum of 5 or more. STEADY: below 5. COOLING: a measured 24-hour window in which stars went down. Cooling is never assigned from an estimate. A repo with zero stars and no measured window has no growth evidence: it shows warming up instead of ≈ estimates, and its momentum and signal badge read warming up until it gets a star or a real reading. The four counts on the home page are taken across every tracked repo with these same rules. They refresh as soon as new readings land, and at least every five minutes.",
      ),
    ],
  },
  {
    id: "early-signal",
    title: msg("Early Signal and calls"),
    body: [
      msg(
        "The Early Signal is a 0–100 score for how likely a repository is to break out next. It blends six signals: star acceleration (30 points: the last day's gain against a usual day, plus growth over the week), fork jumps (15), new contributors (15: authors whose first commit is under two weeks old), commit heartbeat (15), notable stargazers (15: recent stargazers with 1,000 or more followers) and Hacker News (10: points on stories linking to the repo, counted for less after two weeks).",
      ),
      msg(
        "Repositories under 30 days old are compared with each other, not with the whole catalogue. Any repo that just launched grows fast as a share of its small starting star and fork counts, so for young repos the growth parts of star acceleration and fork jumps count only for how far they beat the median young repo at that reading: nothing at the median or below, full credit only at the top 10% of young repos, and never more than an older repo would get for the same growth. Each comparison needs at least 10 young repos with that reading; until then the usual rule applies. This changes scores from the next hourly reading on. Earlier calls and their grades are never changed.",
      ),
      msg(
        "A signal with no evidence yet is left out rather than counted as zero, and the score is taken over the signals that do have evidence. Confidence says how much it rests on: half from how long the repo has been watched (full at 14 days), half from how many signals have evidence. The score stays “warming up” until a repository has 7 days of readings. After that, while less than half of the formula has evidence (for example only star acceleration and the commit heartbeat, 45 of 100 points), no number is shown: the repo reads “Not enough evidence yet”, because a score taken over one or two signals looks more certain than it is. This only changes what pages show; stored scores and calls are unchanged, and calls already need confidence of 60.",
      ),
      msg(
        "When a repository reaches a score of 70 with confidence of 60 or more, Omnivarus logs a dated call on the Called it page and records the star count. Seven and thirty days later it records the star count again. A call is a hit when stars grew at least 10% in 7 days, or at least 25% in 30 days; otherwise it is a miss. Misses stay on the page. A repository is not called again within 30 days. Until the first call exists, the page counts down to the earliest possible call date and shows an example receipt, clearly marked as not a real call.",
      ),
      msg(
        "Every tracked repository is re-read from GitHub about once an hour. Once a day a discovery sweep looks for newly created repositories already picking up stars, whatever their sector. Outside evidence (Hacker News, contributors, stargazers) is gathered for about ten repositories an hour, the most promising first, and refreshed every three days. The score is a signal, not advice.",
      ),
      msg(
        "Evidence history: since 1 Jan 2027 every outside-evidence check is also saved to an add-only table, one row per repository per UTC day, with its Hacker News points and post and its notable stargazers. Rows are never changed or deleted, not even by our own server, and each dossier lists them under Evidence history. Checks before 1 Jan 2027 were not kept: a repository's first row is its last check before that day, dated when it ran. Each Call receipt also shows the readings saved with the Call, under Why it was called; they are part of the Call's fingerprint in the daily record. Evidence counts in the Early Signal only through its Hacker News (10 points) and notable-stargazer (15 points) parts and in confidence; the history itself feeds nothing.",
      ),
    ],
  },
  {
    id: "builder-ratio",
    title: msg("Builder ratio"),
    body: [
      msg(
        "Forks divided by stars. Stars are a lightweight save signal; forks indicate copying activity. Compare both as an audience-shape clue, not a verdict on production use.",
      ),
    ],
    formula: "builder_ratio = forks / stars × 100",
  },
  {
    id: "licenses",
    title: msg("License tiers"),
    body: [
      msg(
        "Each repository's declared SPDX identifier is grouped into Permissive, Weak copyleft, Strong copyleft, Source-available, Creative Commons, Other standard, Custom or Unspecified. This is a first pass, not legal advice.",
      ),
      msg(
        "Creative Commons covers the CC Attribution family (CC-BY-4.0, CC-BY-SA-4.0, CC-BY-NC-4.0 and so on). These are written for content such as docs, data and art, not code; the dossier says what each variant adds (no commercial use, no changed versions, or share alike). CC0-1.0 is a public-domain dedication and counts as Permissive. Other standard means a real SPDX license that is not in one of the groups.",
      ),
      msg(
        "Custom means the repo has a license file that GitHub could not match to a standard license (GitHub reports this as NOASSERTION, with the name Other). Bun and Node.js read this way. It can be the project's own terms, several licenses in one file, or a standard license with extra text. When a dossier is opened, Omnivarus reads that file and looks for the title or fixed sentences of about 30 standard licenses (Creative Commons, GPL family, Apache, MIT, BSD, MPL, BUSL and others). If it finds one, the dossier says the file matches that license's wording and uses its tier; if it finds several, it lists them. What this does not check: whether extra terms were added, whether the wording was edited, or licenses it has no pattern for. Screener, Compare and the home page keep showing GitHub's own answer (Custom). Read the file itself before reusing the code.",
      ),
      msg("Unspecified means no license file was found."),
      msg(
        "Hourly readings refresh stars and forks only. The license is rechecked against GitHub when a dossier is opened: once a day, or at most once an hour while it reads as missing or unrecognised.",
      ),
    ],
  },
  {
    id: "moved-repos",
    title: msg("Moved and renamed repos"),
    body: [
      msg(
        "GitHub keeps a repository's identity when it is renamed or moved to another owner (React moved from facebook/react to react/react). Omnivarus tracks repos by that identity, not by name. Each hourly reading asks GitHub for the current name; when it has changed, the stored name is updated and the old one is kept as an earlier name. Readings, snapshots, calls and the scanner report stay with the repo.",
      ),
      msg(
        "After that, the old dossier address forwards to the new one, the dossier says what the repo was formerly called, a scanner link with the old name opens the same report, and a watchlist entry saved under the old name is switched to the new name (on your device when signed out, in your account when signed in). Community votes and the discussion room move with it.",
      ),
      msg(
        "What this does not do: a rename is only noticed when GitHub reports it at the next reading or when someone opens the old name, so it can take up to an hour. If the old name is later reused on GitHub by a different repository, the name leads to that new repository. Entries in the Called it log keep the name the repo had when the call was made.",
      ),
    ],
  },
  {
    id: "dossier",
    title: msg("Repo dossier readings"),
    body: [
      msg(
        "Commits and maintainer concentration come from up to 100 of the latest default-branch commits in the last 90 days, so busy projects are a partial sample and bots are included. A commit whose email isn't tied to any GitHub account shows as Unlinked email (GitHub files these under a placeholder named invalid-email-address); it is not a person or an account, and it never counts as a builder on a team. Star integrity counts three corroborating signals: a measured 24-hour star gain, at least one commit in 7 days, and a fork-to-star ratio of 2% or more. A low count is not evidence of manipulation.",
      ),
      msg(
        "The heartbeat rule flags measured star growth of 10% over 7 days or 5% over 24 hours when nothing has been pushed for 90 days. Setup time, quick-launch commands and root checks are read from the files at the top of the repository; they are estimates, not tested installs, and subfolders are not scanned. Details refresh at most once a day.",
      ),
      msg(
        "The anomaly radar raises review indicators, never verdicts: under 0.5% forks at 5,000+ stars; a measured 24-hour climb of 25% or more at 1,000+ stars; the heartbeat rule; 200+ stars in a day with no commits in a week; forks outgrowing stars by 50 or more in a day; and 5,000+ stars within 14 days of creation. Growth rules only use measured windows.",
      ),
      msg(
        "The summary under a dossier's description is written from stored data only: sector, language, star and fork counts, measured growth over 7 days (or over the last day while 7 days aren't ready), the stored dependency scan, stored warnings and the repo's Call. A window that isn't measured yet says so instead of guessing, a scan that found nothing is never described as proof of safety, and Web3 summaries say the checks are not a smart-contract audit. The same text, cut to whole sentences, is the page's search description.",
      ),
    ],
  },
  {
    id: "post-quantum",
    title: msg("Post-quantum scanner"),
    formula: msg(
      "score = 100 − 20·vulnerable families − 5·classical libraries (max 20) + 25·ML-KEM + 25·ML-DSA + 10·PQC libraries (max 20)",
    ),
    body: [
      msg(
        "A scan searches GitHub's code index for three quantum-vulnerable families (RSA, ECDSA / ECDH, Curve25519) and two post-quantum ones (ML-KEM / Kyber, ML-DSA / Dilithium), one algorithm name at a time, then matches the repository's dependency list against a list of known crypto libraries. The score is clamped to 0–100: 80 and above reads PQC-ready, 55 and above In transition, below that Not ready. With no public-key cryptography found there is no score.",
      ),
      msg(
        "No post-quantum evidence, no ready grade: when a scan finds neither ML-KEM nor ML-DSA in the code and no post-quantum library among the dependencies, the score is capped at 50, so it reads Not ready however little classical cryptography was found. Stored reports are graded with the current rule each time they are shown, so an older report follows it too. PQC-ready also needs broad post-quantum use: when ML-KEM or ML-DSA is named in fewer than 3 files and no post-quantum library is a dependency, or when more files name classical algorithms than post-quantum ones, the score is capped at 79 (In transition). So one file naming ML-KEM no longer makes a repo read ready, and neither does a little post-quantum code next to a lot of RSA. The report says which cap applied. Matching is still by name, so even an uncapped score is triage, not proof; the evidence ladder on the report shows how strong that evidence is.",
      ),
      msg(
        "Other risks come from the repository's published security advisories, the OSV database for pinned dependency versions (up to 500), the presence of a security policy and the date of the last push. Matching is by name: tests, comments and documentation count as hits, vendored code and indirect use can be missed, and GitHub only indexes the default branch. It is a triage aid, not an audit. A report stays on file until the repository is scanned again, so it can be days or weeks old; each report shows when it was made and how long ago, and is marked once it is older than 24 hours. A signed-in visitor can rescan a repository once its report is 24 hours old. Only the libraries on the Q-Day leaderboard are rescanned automatically. Scans are spaced out to stay within GitHub's search allowance.",
      ),
      msg(
        "The scanner page guides you through four steps: pick a repo, scan it, read the report and share it. The example repos are only links; nothing is scanned until a signed-in visitor presses Run scan. The progress bar counts real seconds against the usual ten and never invents stages. A shared link always opens the latest report for that repository, so it can change after a rescan.",
      ),
    ],
  },
  {
    id: "our-own-encryption",
    title: msg("Is Omnivarus itself post-quantum safe?"),
    body: [
      msg(
        "Partly — and that is the honest answer for almost every site today. The connection between your browser and Omnivarus was checked on 14 December 2026 and negotiates TLS 1.3 with the hybrid X25519 + ML-KEM-768 key exchange when your browser supports it (current Chrome, Edge, Firefox and Safari do). That protects what you send and read here against the “record now, decrypt later” risk.",
      ),
      msg(
        "What is not post-quantum yet: the certificate that proves the site is really Omnivarus is still signed with elliptic-curve keys, as public certificate authorities do not issue ML-DSA certificates yet. Checked on 19 December 2026, both the site certificate and the Google Trust Services intermediate above it (WE1) use P-256 keys. Chrome's rule for 15 March 2027 (see What changed in December 2026) covers P-256 CA keys like that intermediate. Certificates are issued and renewed by the hosting provider, not by Omnivarus, and Omnivarus plans to recheck the chain in February 2027.",
      ),
      msg(
        "Omnivarus stores no secrets worth harvesting: no payment data, no private repository contents. A watchlist and public discussion posts are the most personal things kept.",
      ),
    ],
  },
  {
    id: "community",
    title: msg("Community"),
    body: [
      msg(
        "Every repository has a discussion and every sector has a room. Anyone can read; posting needs a sign-in, and you can delete your own posts. A post shows the name and picture from your Google or GitHub sign-in, taken from the sign-in record itself, which can't be edited inside Omnivarus. A GitHub sign-in runs through WorkOS, whose record holds no name, so right after you sign in the Omnivarus server asks WorkOS for your name and keeps it where members can't edit it; the browser never supplies it. A Google name comes first if you use both, and a GitHub sign-in has no picture. With no name at all, you show as Member plus a short code; your email address is never used. Posts made before your name was stored keep the name they were posted with. Pictures are shown only from Google's or GitHub's image hosts. To keep rooms readable, each member can post 5 times a minute and 30 times a day. Community signals (Boost, Used in prod, Side project, Great docs, Setup friction) are self-reported by signed-in visitors — one per repository and kind per day, ten a day — and are shown as 7-day totals. They are opinions, never mixed into momentum, Early Signal, Called it or any label. On the Screener they have their own Community column, and the Sort menu has a Community signals group (Most boosted, Most used in prod, Best docs) that only changes the order of the list.",
      ),
      msg(
        "Watch counts and signal totals: Omnivarus reports two public totals per repository. The watch count is the number of signed-in members who have that repo on their watchlist; watchlists saved on a device while signed out stay on that device and are never counted, so the real number of people watching is higher. Signal totals are 7-day counts for each of the five community signals. Both are totals only: nobody can see who watched or voted. They are display numbers and never feed Early Signal, Called it or the Breakout label.",
      ),
      msg(
        "On the Screener, every row and card shows Watched by N, up to two signal chips (the signals with the most votes in the last 7 days; signals with no votes are left out) and a Vote button that opens the five signals with their totals. Voting needs a sign-in; reading the totals does not. The Most watched sort orders the list by the watch count, then by momentum, and works with every filter. It is only a sort order: it does not move a repo in any other list. What it leaves out: a low or zero count does not mean nobody is watching, because signed-out watchlists are never counted, and a few votes can put a chip on a repo, so read the number beside it.",
      ),
      msg(
        "Sorts that can't change the order yet are switched off and say why. Most watched shows No watches yet, and Most boosted, Most used in prod and Best docs show No votes yet, until at least one shown repo has a watch or a vote in that kind; they switch on by themselves once one does. These four only run highest first, because lowest first would put the thousands of repos with nothing on top, which is the Momentum order again. When two repos tie on a sort, the Screener breaks the tie by momentum, then stars. On Results, a sort needs at least 2 graded Calls with the number it sorts on (2 day-30 grades for the 30-day gain) before it can be picked.",
      ),
      msg(
        "The Community page shows a live pulse: posts, people posting and active rooms in the last 24 hours, the busiest rooms and when each sector room last had a post. These are counted in your browser from the latest 200 posts, so on a busy day they can undercount. A post can be up to 1,000 characters, and deleting your own post asks you to confirm first.",
      ),
    ],
  },
  {
    id: "disclosure",
    title: msg("Security disclosure rule and malware guard"),
    body: [
      'Disclosure rule: public pages show only a grade or a category for security findings, for example msg("Q-Day readiness 45") or msg("2 known-vulnerable dependencies"). They never show file paths, exploit details, advisory text, affected package names or secrets, and Omnivarus does not store them. Full findings will later be visible only to verified repo owners. Secrets are never shown to anyone. Malware flags stay public, because they protect the people about to download something.',
      msg("The malware guard is described in its own section below."),
    ],
  },
  {
    id: "malware-guard",
    title: msg("Malware guard: what it checks and what it doesn't"),
    body: [
      'The malware guard checks content and activity, never the country, language or name of a repo or its owner. It does not read or run the source code. Wording checks read the description, topics and README for offers of cracked software and key generators, game cheats, paid features for free, stealer or remote-access malware, and password-protected archive downloads; text that is clearly about detecting or analysing malware is left alone. Standard key-generation commands are exempt from the "keygen" wording: ssh-keygen, openssl genrsa / genpkey / ecparam / req, gpg --gen-key and --full-generate-key, age-keygen, wg genkey, keytool -genkeypair, puttygen and similarly named key tools (for example jwt-keygen or step-keygen).',
      msg(
        "File checks look at the top level of near-empty repos (8 entries or fewer) for program files and installers (.exe, .scr, .msi), launcher scripts with no source (.bat, .cmd, .ps1, .vbs), archives, and pre-minified or obfuscated-looking scripts; Omnivarus cannot verify signatures and does not open the files. The activity check fires on 50 or more stars in a day on an owner account under 30 days old with 3 or fewer commits. The fresh-account lure check fires when an owner account and its repo are both under 30 days old, the repo gained 50 or more stars in a day, it has 15 or fewer commits, and its homepage is the owner's own GitHub Pages site (owner.github.io). That is the shape of fake free-download repos for paid desktop software, which avoid the usual wording and keep their files in subfolders. This flag stays once set, even after the account and repo turn 30 days old, so a lure repo cannot wait it out. A real new project can match it too: its owner can email trippydevsolo@gmail.com for a review. The list check fires when a scan finds a dependency in the OSV malicious-packages list.",
      ),
      msg(
        "The fresh-account lure check also counts a repo's average since it was made: 50 or more stars a day on average counts the same as 50 in one day. Lure networks buy their stars in one burst, so a repo read a few days later shows a small day gain but a star total its age can't explain. Its account age and commit count usually come from the dossier, so each hour the guard also reads them directly for up to 4 fresh repos that already look like this from their stored readings (repo under 30 days old, homepage on the owner's own github.io, a spike or that pace). Each repo is read at most once a week, with two GitHub requests cut off after 1.5 seconds.",
      ),
      msg(
        'Game cheats and fake PC ports: the wording check also matches cheat, trainer, mod-menu and hack offers for popular games (Roblox, Valorant, PUBG, Palworld, Warframe, 8 Ball Pool and others), aimbots, wallhacks and no-recoil tools, offers of a PC version of GTA 6, which has none, and "patched" copies of paid apps offered for download. Text about detecting or fighting cheats is left alone.',
      ),
      msg(
        "The same-day star batch check looks for lure networks that star a whole batch of repos at once. When repos made on the same UTC day by at least 5 different owners all sit within 1% (or 3 stars) of each other, and one of them is already hidden by another check, the others with 15 commits or fewer are flagged too. A repo with more commits is never flagged this way, because real projects can land on the same star count, and a repo whose commits haven't been read yet waits until they are. Only repos under 30 days old are compared, and the check is worked out again every hour.",
      ),
      msg(
        "The redirect-page check looks for fake download pages. When a near-empty repo has an index.html at the top level and no folders, Omnivarus reads the text of at most three of its top-level pages and scripts (up to 100 KB each) without running them. It fires when that code sends visitors to a site outside GitHub and also reads their operating system or talks about a download. On an account or repo under 30 days old this flags and hides the repo; on older ones the repo stays listed and is marked Needs review. A plain page that only says a project has moved does not match.",
      ),
      msg(
        'Some repos are hidden by hand after a review, with the same sticky flag: fake free downloads of paid apps (for example "patched" copies of a paid Steam tool), "enhanced" forks of real projects that ship only installers or archives with no source, and repos GitHub has blocked after a takedown notice. Each one is reviewed first and logged, and the same appeal route applies.',
      ),
      'Needs review: when README wording is the only check that fired and the repo is established, the repo is not flagged or hidden. It stays in every list and its dossier shows a msg("Needs review") notice instead. Established means all three: the owner account is at least a year old; there is a real history (more than 3 commits in the last 90 days, or the repo itself is at least a year old); and there is no program file or archive at the top level. Wording in the description or topics, a file check, the activity check or a malicious dependency always flags, established or not.',
      'A flagged repo is left out of the home page, the radar, sector tops and sector counts, builder pages and builder rankings, the builder graph, Compare suggestions, Called it and Early Signal, and the screener hides it unless you untick msg("Hide flagged repos"). Its dossier shows a warning naming each check that fired. Wording in descriptions and topics is checked hourly for every repo; files, README and activity are checked when a dossier is opened, at most once a day. Every time a flag is set, cleared or changed to Needs review, the change and its reason are logged for admins.',
      msg(
        "Anyone signed in can report a repo, and on a flagged repo pick This flag looks wrong to appeal the flag. Reports and appeals are reviewed by hand by an admin, who gets an email for each new one, and they do not flag or clear a repo on their own. This is a warning system, not a guarantee: a flag is not proof of malware, checks can be wrong in both directions, and a repo with no flag is not proven safe.",
      ),
    ],
  },
  {
    id: "adult-content",
    title: msg("Adult-content filter"),
    body: [
      'Lists hide repos about adult content by default: the home page, the screener, sector tops, Early Signal, Hacker News mentions, new discoveries, dossier alternatives and builder pages. Untick msg("Hide adult content") in the Screener or on Builders to see them. Before adult repos show in a list, or an adult repo\'s dossier opens, a one-time notice asks whether you are 18 or older, and adult repos carry an 18+ tag. Saying no keeps them hidden. This is a click-through notice, not age verification: Omnivarus never asks for or checks an age, and the answer stays in your browser only (see Cookies). Adult dossiers are also kept out of search engines. Called it keeps every call, including any made for an adult repo, because calls are never edited or removed.',
      'The filter is rule-based, like the malware guard, and never reads code. It matches adult words in a repo\'s name or description (such as porn, hentai, NSFW, nudity, OnlyFans, msg("for adults") in English, French or Spanish, or promo wording like msg("hot AI photos") or msg("uncensored for 18+"), age gates written as a promise like "18+ only" or msg("18+. Try it"), doujinshi, hanime, ecchi and lewd, and links to known adult promo sites) and exact GitHub topics such as nsfw, hentai, adult-content, uncensored-ai-image-video-generator, hentai2read and ai-futa-generator. A repo that is only about uncensored text models stays listed. A version number like "Node 18+" never counts as an age gate. GitHub topics are read up to GitHub\'s limit of 20, so tags at the end of a long list count too. Words that only contain a term, like Sussex, don\'t match. Repos about blocking or detecting adult content, such as porn-filter hosts lists and NSFW detectors, stay listed.',
      msg(
        "It is a filter, not a safety or content rating. It can miss adult repos that use other words, and it can hide a repo that only mentions one of the terms.",
      ),
    ],
  },
  {
    id: "not-featured",
    title: msg("Not featured: AI safety and software-protection bypasses"),
    body: [
      msg(
        "Some repos stay listed and searchable but are never featured: their name, description or GitHub topics read like a tool built to get around AI safety or software protection. They are kept off the Call board, the home page lists and the Calls pages, are never logged as a Call, and their dossier shows a Not featured note with no share row. Their Early Signal score, labels and readings are unchanged, and a Call made before this rule stays on the record, because Calls are never edited or removed.",
      ),
      msg(
        "The check is rule-based, like the adult-content filter, and never reads or runs code. It matches jailbreak wording only next to AI words (AI, LLM, GPT, Claude, Gemini, Antigravity, Copilot, Cursor, DeepSeek, prompts, models or agents, and the Chinese words for jailbreak and armor-breaking), wording about removing AI safety, refusals or guardrails, abliterated models, and software-protection bypasses such as cracked software, licence bypasses, Windows or Office activators, DRM removal and anti-cheat bypasses. Device jailbreaks and internet-censorship tools such as VPNs are not covered. Repos about defending against jailbreaks, such as jailbreak benchmarks, detectors and datasets, stay featured.",
      ),
      msg(
        "It is a featuring rule, not a malware verdict or a safety rating. It can miss tools that use other words, and it can hold back a repo that only mentions one of the terms.",
      ),
    ],
  },
  {
    id: "warming",
    title: msg("Warming up and ≈ estimates"),
    body: [
      "Omnivarus only calls a number measured when it took the readings itself. “Warming up” means there are not enough readings yet: a 24-hour window needs a reading at least a day old, the Early Signal needs 7 days, and hit rates need calls that are 7 or 30 days old. A warming number is never shown as 0 or 0%.",
      msg(
        "A ≈ prefix marks an estimate worked out from a repo's lifetime star rate. It is not observed growth. Estimates never earn a Breakout label, never count as Cooling and are replaced by the measured value as soon as one exists. In the screener, in both list and grid view, windows that are not measured yet read “warming” instead of showing the estimate.",
      ),
    ],
  },
  {
    id: "roadmap",
    title: msg("Roadmap and community requests"),
    body: [
      msg(
        "The Roadmap page has three parts. The main roadmap lists what Omnivarus is building by phase, each item marked Shipped, In progress or Planned. The future roadmap lists ideas that would need funding and a team; they are ideas, not promises, and none has a date. Community requested lists features suggested by signed-in visitors. Anyone signed in can upvote a roadmap item or a request; pages show vote totals only, never who voted or who suggested something.",
      ),
      msg(
        "Every suggestion is checked automatically before it is saved. The check is plain rule-based matching on keywords and shared words; no AI reads it. If it matches something already on a roadmap, you are shown that item and can upvote it instead. If it shares 60% or more of its words with a request that is already public, or with one of your own, your suggestion becomes an upvote on that one; requests still waiting for review are never matched or shown to anyone else. It is blocked, with the reason shown, if it is empty, too short, only links, has more than 2 links, repeats something you already sent that day, is your fourth suggestion in a day, or breaks a house rule: no paid rankings or paid call placement, no removing or hiding malware flags, no exposing security details or secrets, nothing that targets a country or a group of people.",
      ),
      msg(
        "A suggestion that passes is shown publicly at once only if your account is at least 7 days old and has had no rejected posts. Otherwise it waits for an admin, and until then only you can see it. Admins can approve, reject, remove or mark any request Planned or Shipped, and every automatic decision and admin change is logged with its reason for admins. What the check does not do: it cannot understand meaning, so it can miss a duplicate worded very differently or wrongly match one that only shares words, which is why admins can always overrule it. A request being listed, upvoted or marked Planned is not a promise that it will be built.",
      ),
    ],
  },
  {
    id: "shortcuts",
    title: msg("Keyboard shortcuts and hover previews"),
    body: [
      msg(
        "On a keyboard, / opens search and ? opens quick answers. Press g, then a letter, to jump to a page: h Home, s Screener, c Called it, b Builders, w Watchlist, x Compare, q Q-Day, r Roadmap, m Method. Shortcuts pause while you type in a box or while a pop-up is open.",
      ),
      msg(
        "With a mouse, resting on a repository name in a list shows a preview with its description, stars, forks, 24-hour growth, momentum, language, license, last push and topics. The preview only repeats what Omnivarus has already stored for the list; it makes no new request, a 24-hour figure that is not measured yet reads warming, and it does not appear on touch screens, where tapping opens the dossier.",
      ),
    ],
  },
  {
    id: "share-images",
    title: msg("Link previews when you share"),
    body: [
      msg(
        "When you paste a dossier or the Called it page into Discord, X, WhatsApp, Slack or a similar app, it shows a picture of the page. A dossier picture shows the repository name, its description and four stored numbers: stars, 7-day star growth, Early Signal and momentum. Early Signal shows once the repo has its 7 days of readings. A repo that has been called also carries a stamp with its Call number and date, the stars it had at the call, its star growth since then and its 7-day grade (Hit, Miss, or the day it's due). The grade comes from stars only, as on the receipt. README cards and the embeddable widget share the same signature: a green top edge and the // OMNIVARUS line, with the same Call number and date when the repo has one. Badges keep their small size and plain look. Called it shows the number of calls logged and the 7-day and 30-day hit rates. Compare has its own Download image button.",
      ),
      msg(
        "The pictures are drawn from the readings Omnivarus already has; making one never starts a new GitHub lookup. A repo with no measured growth reads Warming up instead of an estimate, a 7-day figure that is not measured yet reads Warming up, and a hit rate reads Pending until a call has been graded. A repo that isn't tracked, or is hidden by the malware guard or the adult filter, gets a plain card with only its name. Apps keep their own copy of a preview, so a picture you shared earlier can show older numbers than the page does now. Characters outside basic Latin (such as emoji or Chinese text in a description) are left out of the picture.",
      ),
      msg(
        "Builder profiles, sector pages, the Sectors page and Weekly movers have their own pictures too, from the same stored readings. A Builder picture shows how many of their repos are tracked, their total stars, the stars gained in 7 days across repos with a measured week, and their top repo by measured momentum. A sector picture shows its repos, median momentum, how many measured repos rose in 24 hours and its loudest repo. The Sectors picture shows the three sectors with the highest median momentum, and the Weekly movers picture shows the four repos that gained the most stars in a measured 7 days. Anything not measured yet reads Warming up. Each dossier also has a Share row: Copy link, Post on X with the repo name and the link, and your phone's share menu where it has one. Repos hidden or held for review by the malware guard, and adult repos, get no Share row.",
      ),
    ],
  },
  {
    id: "translate",
    title: msg("Languages and translation"),
    body: [
      msg(
        "The language menu in the header switches pages into one of 12 languages in one click, and text not translated yet shows in English: English, French, Spanish, Portuguese, German, Chinese, Japanese, Korean, Hindi, Arabic, Russian and Afrikaans. The page changes in place without reloading, Arabic reads right to left, and your choice is kept in one small cookie (omv_lang) so every later page arrives in your language. The Cookie policy describes it.",
      ),
      msg(
        "These translations are made by machine from the English: first with free open-source translation models (Argos Translate and OPUS-MT), then filled in and reworded with help from Grok, an AI assistant. No translator has checked them. They are checked automatically, but some wording will be clumsy or plain wrong. Where a translation is missing or failed its checks, the English shows instead. Words a person has checked are kept in a hand-written list that always wins, and the translation run never replaces a translation it did not write. Counts use each language's own plural forms where they are written by hand (Russian, Arabic, French, Spanish, Portuguese, German and Hindi, for the most common counts such as repos, stars, days and posts); other counts use the plain form. A one-line note under the header says the page is machine-translated and links to a short form for suggesting a better wording; you can hide it. Afrikaans now covers the site's own text, like the other languages, though some wording may still be clumsy. They cover the whole site's own text, Docs, the FAQ, the glossary, the Roadmap, the changelog and the legal page headings included. A translated legal page says at the top that the English version applies if the two differ. Repo names, code, commands, descriptions, READMEs and posts are never translated by the menu. Dates and relative times such as 5 minutes ago follow your language.",
      ),
      msg(
        "For any other language, More languages opens the current page through Google Translate. That sends the page to Google under Google's own terms, and on that copy sign-in and live updates may not work. The English Terms of Service and Privacy policy are the ones that count; a translation of them is only a help.",
      ),
      msg(
        'Live text has its own Translate button: a repository\'s description, its "What it is" summary and each discussion post. It translates into the language you picked in the menu. While the site is in English, that target is English, so a description written in another language can be read in English.',
      ),
      msg(
        "Where the browser has built-in language detection and on-device translation (recent Chrome and Edge on desktop, at the time of writing), the text is translated inside your browser. Omnivarus's servers are not involved and nothing is sent anywhere, though the browser may download a language pack the first time. If the browser reads the text as already being in your language, it says so and does nothing.",
      ),
      msg(
        "On a dossier, the description and the What it is summary translate by themselves when the page opens, if the browser reads them as another language and already has the language pack. Nothing is downloaded or sent for this; Hide translation puts it away. In other browsers, or when a pack would have to be downloaded first, they wait for the Translate button.",
      ),
      msg(
        "When a description mixes another script, such as Chinese, Japanese, Korean or Russian, with an English sentence the author wrote, the dossier shows that English part on its own, word for word as the author typed it. It is not a translation and nothing is sent anywhere. Product names, version numbers and lists on their own do not count as English. While the site is in English, the description then does not translate itself; the Translate button still translates the whole text.",
      ),
      msg(
        "In every other browser, or for a language pair the browser cannot handle, the button shows a link to Google Translate instead. Opening that link sends the text to Google, under Google's own terms; nothing is sent unless you open it. Text over 1,500 characters is cut for the link.",
      ),
      msg(
        "What it does not do: translations are machine-made and can be wrong, and they are not saved. READMEs are not translated; More languages (Google Translate) can translate a whole page, live text included.",
      ),
    ],
  },
  {
    id: "faq",
    title: msg("Quick answers"),
    body: [],
    faq: FAQ.map((e) => [e.q, e.a]),
  },
  {
    id: "limitations",
    title: msg("Limitations"),
    body: [
      msg(
        "Stars can be bought or botted; the malware guard catches only the narrow spike pattern described above. A repository is refreshed when its sector comes around, so short windows can lag by up to an hour. Sector assignment follows the search that first found the repository. A missing license declaration is not permission to reuse code, and dependencies may carry separate terms.",
      ),
      msg("Omnivarus is independent and not affiliated with or endorsed by GitHub."),
    ],
  },
  {
    id: "called-it",
    title: msg("Called it: the track record"),
    body: [
      msg(
        "When a repo reaches an Early Signal score of 70 with confidence 60 or more, and has 7 days of readings, Omnivarus logs a dated call. Seven and thirty days later it records what happened.",
      ),
      msg(
        "A call is a hit when stars grew at least 10% in 7 days or 25% in 30 days. Calls are never edited or removed, so misses stay visible next to hits.",
      ),
      msg(
        "Grading uses Omnivarus's own readings: the 7-day grade takes the last reading at or before the moment the call turns 7 days old, and the 30-day grade the same at 30 days. In the 15 minutes before each mark the Call's repo gets its own reading, so that reading is normally minutes old; the grade looks back at most 24 hours and never uses a reading from after the mark. With no reading in that window the Call stays ungraded rather than guessing. If GitHub no longer serves the repo when a grade is due (deleted, made private or blocked), the Call is graded a miss and marked Repo gone; no star count is made up for it.",
      ),
      msg(
        "Each call shows as a receipt: the stars stored at the call, the stars now, and how far it has come toward the 7-day target. That progress is live and is not a grade; only the 7-day and 30-day readings grade a call.",
      ),
      msg(
        "Once a call has its 7-day grade, its receipt and its row in Already called move on to the 30-day target: +25% from the same stars at the call. A 7-day hit doesn't make the 30-day grade automatic. A call under the line of its next grade is tagged Behind target, the same size and place as Above target, so a miss in the making shows as plainly as a win. Neither tag is a grade.",
      ),
      msg(
        "The Call board lists every repo past its 7 days of warm-up, ranked by Early Signal, 25 a page, with Next, Previous and Go to page. Each row shows the score and confidence against the call line and what is missing: points to go, confidence to go, over the line (it is called at the next hourly reading if it still qualifies), Repos called in the last 30 days are not on the board and not in its count: the board links to Already called (/calls/called), which lists every Call, 25 a page, with Next, Previous, Go to page and sorts (newest, oldest, closest to target, grade due soonest, most stars gained, biggest % gain). Each row shows its score at the call, today's score, its stars against the 7-day target and a link to its receipt. The main Calls page shows the top 5 calls by progress toward the same +10% 7-day target (not by raw stars, which would always favour the biggest repo); a call still running uses its latest reading and can move until its grade, and a graded call keeps its 7-day result. A call that passes its target before grade day is marked \"Above target\": that is progress only, never a hit, because the grade is the day-7 reading and stars can still fall (for example when GitHub removes fake stars). The 7-day and 30-day targets stay fixed. Today's score is shown for context only; a call is graded on stars alone. You can filter by sector, show only repos within 10 points of the line, or search by name. Flagged and adult-content repos are left out, the board can lag the hourly reading by up to two minutes, and community votes never change a score. It is not a forecast.",
      ),
      msg(
        "Every Call has its own page at omnivarus.dev/calls/<number>, where Call #1 is the first call ever made. It shows the same receipt as the Calls page, with a link to copy, a link preview picture with the score and stars at the call, and the 7-day result once it's graded. Until then the picture says when it's due.",
      ),
      msg(
        "Sweep finds lists every repo the daily discovery sweep has found, newest first, 20 a page. The found time is the repo's first reading on Omnivarus, worked out from its latest score and the days of readings behind it, so it is accurate to the hourly reading. The repo's own creation date on GitHub sits beside it. Repos that are later flagged, made private or deleted drop out of the list.",
      ),
    ],
  },
  {
    id: "calls-proof",
    title: msg("Tamper-proof calls: the daily fingerprint"),
    body: [
      msg(
        "Once a day, between 01:00 and 02:00 UTC, Omnivarus publishes a fingerprint of every call to the calls-ledger branch of its public GitHub repository, trippydevsolo-lgtm/omnivarus. Each day gets one new file, ledger/YYYY-MM-DD.json, and earlier files are never edited or replaced. GitHub's commit history shows when each file was added, so the record sits outside this site.",
      ),
      msg(
        "If the daily fingerprint is missed, an hourly backup publishes it later the same day, from 02:00 UTC onward. The 01:00 UTC Workflow stays the primary path.",
      ),
      msg(
        "A fingerprint is a SHA-256 hash. Each call gets up to three. The call fingerprint covers everything fixed when the call is made: join with | the text v1, the call id, the repo id, the repo name, the call time as Unix milliseconds, the score, the confidence, stars at call, forks at call, and the reasons as JSON with keys sorted and no spaces. The 7-day and 30-day result fingerprints cover v1, the call id, 7d or 30d, the star count recorded and the time it was recorded as Unix milliseconds; they are empty until that result exists. The file also carries one fingerprint for the whole list (each line is id:call:7-day:30-day, with - for an empty result, joined by line breaks) and the previous day's fingerprint, so the files form a chain.",
      ),
      msg(
        "To check: download the calls as they are now from omnivarus.dev/api/public/calls.json, recompute the fingerprints, and compare them with any earlier daily file. Every call in a file must still exist with the same call fingerprint, and a result that was published must not have changed; a result that was empty may be filled in later. The Check it now button on the Called it page does exactly this in your browser against the latest file, and contacts GitHub only when you press it.",
      ),
      msg(
        "What it does not prove. A call is first fingerprinted at the next daily run, so up to about a day passes in which a change would not show. It shows that calls were not changed after publication, not that a call was a good prediction or that the score behind it was right. It relies on GitHub's history: the repository owner could rewrite that branch, which anyone who kept a copy of an earlier file, or of the chain, would detect. A call disappears only when its repo turns private and is removed; the check then reports it as no longer listed.",
      ),
    ],
  },
  {
    id: "badges",
    title: msg("Badges, cards and widgets"),
    body: [
      msg(
        "Every dossier has a Badges and embeds panel with three ways to show a repo elsewhere. A README badge (omnivarus.dev/api/public/badge/owner/name) shows one number: momentum (the default), 7-day growth, the signal label, the Q-Day grade, or Featured; add ?metric=growth, signal, qday or featured to pick one and ?style=flat for square corners. A repo card (/api/public/card/owner/name) is a small picture with stars, 7-day growth, momentum, the Q-Day grade and a 7-day star line, for READMEs where scripts can't run; add ?theme=light for a light card. A widget (/api/public/embed/owner/name) is the same card as a small web page for an iframe on your own site or docs, with a link to the dossier.",
      ),
      msg(
        "They are drawn from the readings Omnivarus already has stored, so loading one never calls GitHub, and they are kept for a few minutes before being drawn again. The same rules as the site apply: no measured growth reads Warming up instead of a number, a repo never scanned reads Not scanned, and a repo hidden by the malware rules shows its name only. The widget runs no scripts, sets no cookies and records nothing about who views it. Anyone can embed any tracked repo; a badge is not an endorsement of the repo, by us or by its owner.",
      ),
      msg(
        "The Featured badge is earned, never bought, requested or switched on by hand. It reads called #n once a repo has a Call on the public record, and the Call stays on it whether that Call was graded a hit or a miss. Otherwise it reads breakout while the repo's measured growth alone reaches Breakout with all three windows measured, momentum of 50 or more, and at least 250 real stars gained in 7 days and 25 in the last day, so a tiny repo can't earn it on percentages alone. It drops back to tracked when that growth does. Community boosts never count. omnivarus.dev/badge finds the badge for any tracked repo and lists every repo that has earned Featured right now.",
      ),
    ],
  },
  {
    id: "api",
    title: msg("Free public API"),
    body: [
      msg(
        "A free, read-only JSON API with no key or sign-up. Start at omnivarus.dev/api/public/v1 for the list. /api/public/v1/repos/owner/name returns one tracked repo: stars, forks, when it was last read, 1-hour, 24-hour and 7-day growth each marked measured or not, momentum, the signal label, Early Signal and the Q-Day grade. /api/public/v1/signals returns the top of the radar: ?sort=momentum, early or stars, ?limit=1 to 100 (25 by default) and ?sector= a sector name in any case, such as rust or Coding Agents; a name that matches no sector returns 400 with the list of sectors. /api/public/v1/calls returns every call as stored, the same rows as /api/public/calls.json.",
      ),
      msg(
        "Answers come from stored readings only, never a live GitHub lookup, and may be reused for up to five minutes (one hour for the Calls files). Each server also keeps recent answers in memory for up to two minutes (one for calls), badges, cards and widgets included, so a new reading or a newly hidden repo can take that long to show. Momentum is null until growth has been measured, a growth figure with measured: false is an estimate, and Early Signal says warming_up for a repo's first 7 days, or insufficient_evidence (with the share of the formula that has readings) while less than half of its formula has readings. The signals list leaves out adult and malware-flagged repos, like the Screener's default view; a single repo hidden by the malware rules returns 404. A single repo matched by the adult filter is still returned, with adult: true, so apps that should hide adult repos filter on that field; its preview picture shows only its name, and its badge and widget work as for any other repo, because a repo's owner embeds those on their own pages. Fields may be added in version 1 but not renamed or removed; a breaking change gets /v2. Please cache what you fetch and keep to a few requests a minute. There is no uptime promise, and nothing here is financial or security advice.",
      ),
    ],
  },
  {
    id: "from-oss-insight",
    title: msg("Coming from OSS Insight"),
    body: [
      msg(
        "OSS Insight shut down on 4 December 2026. Its site is now a read-only archive, its API returns 410 Gone and its README widgets show their last snapshot. Here is where each part you may have used lives on Omnivarus, and what we don't have.",
      ),
      msg(
        "Repo analytics: open a repo's dossier at omnivarus.dev/repo/owner/name for stars, forks, 1-hour, 24-hour and 7-day growth, Early Signal, licence, safety checks and the Q-Day grade. Compare: /compare puts up to four repos side by side. Trending: the Screener, the homepage and the Call board rank by measured growth. Collections: each of our sectors has its own page at /sector/<name>. Developer analytics: Builders at /authors. README widgets: badges, repo cards and iframe widgets, all at omnivarus.dev/badge. API: the free public API at /api/public/v1, with no key.",
      ),
      msg(
        "What we don't have: star history from before we started tracking a repo (our figures start at our first reading; hourly readings are kept 30 days and one reading per repo per day is kept long term), pull request, issue and commit history, contributor locations and companies, the plain-English Data Explorer, and GitHub events back to 2011. Old OSS Insight links and widget URLs don't forward to us; swap them for ours by hand. For deep history, OSS Insight's own dataset (GitHub events up to 30 November 2026) is free to download.",
      ),
    ],
    sources: [
      {
        label: "OSS Insight shutdown announcement",
        url: "https://ossinsight.io/blog/ossinsight-is-shutting-down",
      },
      { label: "OSS Insight dataset downloads", url: "https://ossinsight.io/data" },
    ],
  },
  {
    id: "your-data",
    title: msg("Download your data"),
    body: [
      msg(
        "Signed in, open Profile and press Download my data. You get one JSON file with everything Omnivarus stores for your account: your email, when you joined and last signed in, which sign-in methods are linked (provider names and dates only, no tokens), your watchlist, followed builders, signal and Roadmap votes, discussion posts, Roadmap suggestions with the automatic check's decision, repo reports you sent, and any role on your account.",
      ),
      msg(
        "The file is made from our database when you ask, only for the account you are signed in with, and goes straight to your browser; we keep no copy. Things kept only in your browser, such as a watchlist made before you signed in or recently viewed repos, are not on our servers, so they are not in it. Public repo data isn't about you and is left out. You can download it up to three times in ten minutes. To have your account and its data deleted, write to us (see Privacy).",
      ),
    ],
  },
  {
    id: "maintenance",
    title: msg("Maintenance banner"),
    body: [
      msg(
        "An admin can switch on a one-line notice that shows under the header on every page while the site is being worked on, with an optional message of up to 200 characters. Only admins can change it; the database enforces that, not the page.",
      ),
      msg(
        "The banner is only a notice. It does not close the site, pause readings, calls or the daily fingerprint, or change any number. Visitors see a change within about five minutes, and it stays on until an admin switches it off.",
      ),
    ],
  },
  {
    id: "rate-limit",
    title: msg("GitHub rate-limit watch"),
    body: [
      msg(
        "Readings, discovery and the evidence panels all ask GitHub, and GitHub allows only so many requests an hour. Every hour the scheduled job asks GitHub how much is left, which costs nothing, and admins can see the same numbers on the Site controls page. When less than 20% of a limit is left, or it is used up, one warning goes to our error tracking for that limit until it resets.",
      ),
      msg(
        "The watch only tells us; it does not slow anything down or change a reading. While a limit is used up, the requests that hit it are skipped and tried again on a later hourly run, so some numbers can be up to an hour or two older than usual. The warnings hold only GitHub's counts and reset time, nothing about visitors.",
      ),
    ],
  },
  {
    id: "error-tracking",
    title: msg("Error tracking and uptime"),
    body: [
      msg(
        "When a page in your browser or one of our servers hits an error on omnivarus.dev, a short report goes to Sentry so we can see and fix it. A report holds the error message, where in our code it happened, the page path without its query string, and the browser type. We tell Sentry not to store IP addresses, and we never send account ids, emails, cookies, form contents or recordings of visits. Emails and access tokens are blanked out of error text first.",
      ),
      msg(
        "Reports are capped at ten a minute per page or server, and the same error is sent once. Errors caused by browser extensions or cancelled requests are ignored. Sentry also loads omnivarus.dev every five minutes and alerts us if it fails twice in a row. Nothing here changes a score, a reading or a call.",
      ),
      msg(
        "The hourly jobs also send Sentry one cron check-in, monitor hourly-jobs, from the malware-guard tick at minute 20 of each hour. The check-in holds the job status only: no visitor data. Two missed or failed hours in a row raise an alarm; one later success clears it. A check-in that cannot be sent never stops the tick.",
      ),
    ],
  },
  {
    id: "discord-alerts",
    title: msg("Discord alerts"),
    body: [
      msg(
        "The Omnivarus Discord has two alert channels. #call-alerts gets a short post when a new Call is made and when a Call is graded at 7 or 30 days (hit or miss, with the star change since the call). #breakouts-alerts gets a post when a repo newly reaches Breakout. Breakout here means the same as on the site: measured growth only, never an estimate. Each post links to the repo's dossier or to Called it.",
      ),
      msg(
        "Posts go out after the hourly scoring run, at most five an hour in each channel plus one line for the rest, so Breakouts never push Calls out. Each Call and grade is posted once. A repo that stays in Breakout is posted once, and again only if it drops out for a week and comes back. Malware-flagged and adult repos are never posted, and posts never ping anyone. The posts carry only public repo data, nothing about visitors. Alerts are best effort: if Discord is down, that hour's posts are skipped, and the site's own pages stay the record. Alerts for your own watchlist show inside the site instead (see Watchlist alerts); they are not posted to Discord. Site admins can send one line marked TEST to each channel from site controls, at most once a minute per channel, to check posts still arrive.",
      ),
    ],
  },
  {
    id: "compare",
    title: msg("Compare"),
    body: [
      msg(
        "Compare takes up to four repos and shows them side by side: stars, growth, forks, commits, license, post-quantum reading, setup readiness, languages, community signals and Early Signal.",
      ),
      msg(
        "Verdicts are written by fixed rules from those numbers, not by an AI model. Speed verdicts and the chart stay warming up until there is a day of readings.",
      ),
    ],
  },
  {
    id: "builders",
    title: msg("Builders, moves and the graph"),
    body: [
      msg(
        "A builder profile shows their tracked repos, tracked stars, sectors, launches in the last 90 days, the other tracked repos they commit to, who they build with, and the hit rate of calls made on their repos.",
      ),
      msg(
        "A builder is rising when their newest repo gained stars over the last 7 days at least 2× faster than the middle lifetime stars a day of their older tracked repos, at 3 or more stars a day this week, with at least two older repos to compare. The week is measured from the repo's daily star close 7 days ago; a repo younger than that counts every star since it was made. A repo whose week was not measured is left out.",
      ),
      msg(
        "Rising history keeps the Rising list once a UTC day, from the first check of the day, starting 1 Jan 2027. A saved day is never changed. Pick a day on the Rising tab to see it. Builder moves keep every move ever recorded, with pages, a page box, and newest or oldest first. Both are display only: they never feed Early Signal, Calls or a label.",
      ),
      msg(
        "A builder move is flagged when someone with 1,000+ followers starts a repo under 30 days old, or makes their first commits to an existing repo within the last 14 days. Moves count toward that repo's Early Signal, in the notable-builders part.",
      ),
      msg(
        "Builder moves leave out the same accounts as the builder graph: AI co-author tags, GitHub's web-commit account and bots. They never start or join a repo, and never count toward its Early Signal.",
      ),
      msg(
        "Before a move counts as joined, Omnivarus asks GitHub whether that builder committed to the repo before the 14-day window. Any earlier commit, or no answer from GitHub, means no move.",
      ),
      msg(
        "The builder graph links builders to the repos they committed to in the last 90 days. Omnivarus reads commits for a few repos every hour, so the graph fills in over days.",
      ),
      msg(
        "The graph shows the 45 most connected people, ranked by how many tracked repos they commit to. Accounts that show up in commit data but aren't people building the repo are left out and counted under the graph: AI co-author tags such as claude (from \"Co-authored-by: Claude\" lines), copilot and codex, GitHub's web-commit account web-flow, and any account ending in [bot]. A hollow circle is an owner account, usually an organisation, with no commits of its own in what we read. Squares grow with stars. Search jumps to a builder or repo on the map, the sector picker keeps only that sector's repos and the builders who commit to them, and the zoom buttons, Ctrl + scroll or a pinch read the crowded middle. Picking a node never changes a score; the graph is display only.",
      ),
      msg(
        "Most followed is a tab on the Builders page. It lists builders by follows made on Omnivarus while signed in. Until there are 25 follows in total it has no numbered ranks: builders are listed by total follows, then by name, because a handful of follows can't rank anyone. From 25 follows it ranks them by new follows in the last 7 days first, then total follows. Only totals are shown, never who follows whom. A builder's GitHub follower count is a separate number, shown on their page and labelled GitHub followers.",
      ),
      msg(
        "The Builders page has a Table view and a Cards view (phones always show cards). Builders are ranked by the momentum of their best repo above zero, the same top repo their profile shows, so owning more repos doesn't add up and a repo losing stars never pulls a builder down. A card's \"vs top 10%\" bar is that builder's best-repo momentum as a percent of the top-10% mark on the same list (the 90th percentile), capped at 100%, so the top 10% all show a full bar. Omnivarus uses that mark rather than #1 so one runaway repo can't shrink every other bar to nothing. It compares positions on this list only: it is not a quality score, and it moves every hour as readings change.",
      ),
      msg(
        "What the Builders lists leave out: the same repos the Screener hides by default. A repo flagged by the malware guard (#malware-guard) or matched by the adult-content filter (#adult-content) is not counted in a builder's repos, stars, momentum, top repo or top sector, and is left out of rising builders, builder moves, the builder graph and a builder's contributions and collaborators. A builder with no remaining repos drops off the ranking, and off Most followed too. The adult filter is on by default; untick \"Hide adult content\" on Builders to rank every builder, including adult ones. The momentum ranking lists every builder, 25 a page, with numbered pages and a page jump. These are the same wording and topic rules as the Screener, so they can miss things and can be wrong; they are filters, not safety ratings.",
      ),
    ],
  },
  {
    id: "qday",
    title: msg("Q-Day readiness"),
    body: [
      msg(
        "The Q-Day leaderboard runs the post-quantum scanner over a hand-picked list of widely used crypto, auth and infrastructure libraries, one library every ten minutes, and reads each again weekly.",
      ),
      msg(
        "Language and category averages appear once three libraries in the group have a score. Libraries where no public-key cryptography was found get no score and are left out of averages.",
      ),
      msg(
        "Every score is a first-pass reading, not a security audit: the scanner matches algorithm names in public code and dependency lists and cannot judge how they are used.",
      ),
    ],
  },
  {
    id: "evidence-levels",
    title: msg("Evidence levels: Mentioned, Implemented, Verified, Adopted"),
    body: [
      msg(
        "Every post-quantum scan and every leaderboard row now says how far the proof goes, on a four-step ladder. Mentioned: ML-KEM, ML-DSA, Kyber or Dilithium appear in the repository's files. Docs, comments and tests count as hits, so a mention alone proves nothing about use. Implemented: the repository depends on a known post-quantum library, read from GitHub's dependency list.",
      ),
      msg(
        "Verified means independently tested, and nothing reaches it yet: Omnivarus has no independent test source, so the step stays empty rather than being filled with a guess. Adopted means measurable use across the ecosystem and is not measured yet.",
      ),
      msg(
        "What it does not check: Omnivarus does not read source code, so a library that writes its own ML-KEM (rather than depending on one) stays at Mentioned, unless it is one of the few known post-quantum libraries Omnivarus already recognises as dependencies (liboqs and its Go and Python bindings, noble-post-quantum, CIRCL), which count as Implemented. The levels are labels beside the score; the score formula above is unchanged. A README naming a standard is never treated as proof that a project is secure or uses it.",
      ),
    ],
  },
  {
    id: "december-2026",
    title: msg("What changed in December 2026"),
    body: [
      msg(
        "On 2 December 2026 the US NSA told owners of national security systems to speed up their move to post-quantum cryptography, citing recent discoveries that frontier AI companies had disclosed to the US government, and asked for an inventory of elliptic curves other than P-384 and P-521. On 5 December Anthropic and OpenAI said the findings came from their research and that NIST's post-quantum standards (ML-KEM, ML-DSA) are not affected.",
      ),
      msg(
        "On 3 December the Chrome Root Program announced that from 15 March 2027, 00:00 UTC, Chrome will block TLS certificates whose chain includes a CA certificate with an ECDSA P-256 key. On 18 December Germany's BSI advised organisations that cannot move to post-quantum cryptography quickly to replace 256-bit curves with curves of at least 384 bits, as a precaution. On 17 December W3C described its own work: adding ML-KEM and ML-DSA to Web Crypto, letting WebAuthn passkeys move to new algorithms, post-quantum support in WebRTC, and faster review of quantum-resistant Verifiable Credentials.",
      ),
      'What is not known: no agency or company has said publicly which algorithm the discoveries affect, nothing public shows a 256-bit curve broken, and no attack has been published. So Omnivarus labels 256-bit curves msg("under watch"), never "broken". A scan gets msg("256-bit curve: under watch") when it finds Ed25519 / X25519 or a dependency built on a 256-bit curve, and msg("Possible 256-bit curve: under watch") when it finds ECDSA / ECDH or a library that supports several curve sizes, because names alone cannot tell the size. The label never changes a score.',
      msg(
        "Also worth knowing for supply-chain watching: RFC 9943 (June 2026, IETF Standards Track) defines the SCITT architecture, a way to publish signed statements about software in transparency logs anyone can audit. Omnivarus does not check for it yet.",
      ),
    ],
    sources: [
      {
        label: msg(
          "W3C: What W3C is doing on cryptographic agility and PQC transition (17 Dec 2026)",
        ),
        url: "https://www.w3.org/news/2026/what-w3c-is-doing-on-cryptographic-agility-and-pqc-transition/",
      },
      {
        label: msg("Cloud Security Alliance: Chrome's P-256 CA distrust (5 Dec 2026)"),
        url: "https://labs.cloudsecurityalliance.org/research/csa-research-note-chrome-p256-ca-distrust-pki-dependency-202/",
      },
      {
        label: msg("PQC Ready: post-quantum situation briefing (16 Dec 2026)"),
        url: "https://pqcready.eu/en/briefing",
      },
      {
        label: msg(
          "RFC 9943: An Architecture for Trustworthy and Transparent Digital Supply Chains",
        ),
        url: "https://www.rfc-editor.org/info/rfc9943/",
      },
    ],
  },
  {
    id: "supply-chain",
    title: msg("Supply chain: OpenSSF Scorecard"),
    body: [
      msg(
        "The Trust & security part of every dossier has a Supply chain panel. It shows the repository's OpenSSF Scorecard reading, fetched live from Scorecard's free public API (api.securityscorecards.dev) when the dossier opens, and kept for up to six hours so busy pages don't call it on every view. Nothing is saved in Omnivarus's database.",
      ),
      msg(
        "Tracked repos only: this panel and the other live evidence panels in a dossier (dependency safety, build integrity, secrets hygiene, AI and agent security, identity and passkeys, star check and the rest) read GitHub and other outside sources only for a repo Omnivarus already tracks, under the name on file. A request naming any other repo is refused before anything is looked up, so the shared GitHub allowance can't be spent on repos nobody added. To see the panels for a new repo, sign in and add it first.",
      ),
      msg(
        "Renamed or moved repos: Scorecard can keep a reading under a repo's earlier name for a while (React moved from facebook/react to react/react, and Scorecard still files it under the old name). When Scorecard has nothing under the current name, Omnivarus looks for an earlier name in the github.com links in the repo's README, as it is now and, for repos over a year old, as it was a year ago. It tries up to three names, and uses one only when GitHub itself redirects that name to this same repository. The panel then says which name the reading is filed under. What this does not do: GitHub publishes no list of a repo's past names, so an earlier name the README never linked to is not found, and the panel says there is no reading.",
      ),
      msg(
        "The panel shows the overall score out of 10, the date Scorecard last scanned the repo, and ten supply-chain checks: safe CI workflows, least-privilege tokens, pinned dependencies, signed releases, branch protection, code review, no checked-in binaries, no open known vulnerabilities, SBOM and publishing from CI. Each check reads Pass at 8 or more, Partial at 4 to 7 and Not met at 0 to 3; Not decided means Scorecard could not tell or did not run that check. The overall band is Strong at 8 or more, Fair at 6, Weak at 4 and Poor below. A reading older than 30 days is marked as possibly out of date.",
      ),
      msg(
        "Repos Scorecard has not scanned get basic checks instead, labelled Omnivarus file check so they are never mistaken for Scorecard grades: whether a security policy exists (the repo's own SECURITY.md or the owner's default), whether GitHub lists a license, whether Dependabot or Renovate is set up, and how long ago the repo was last pushed. They come from the details Omnivarus already reads from GitHub at most once a day, so they add no requests. They are plain facts, not a grade, and never change any score.",
      ),
      msg(
        "What it does not check: the grades are Scorecard's, made by automated heuristics on public repository settings and files, not by Omnivarus and not by a person. They are not a security audit, they say nothing about whether the code itself is safe, and a high score does not mean a project is free of malware. Scorecard scans about a million widely used projects each week, so many new or small repos have no reading; no reading is not a bad grade. The grades never change momentum, Early Signal, Called it or the Q-Day score. The AI and agent security panel (#agent-security) is the second part of this chapter; checks for SCITT transparency statements (RFC 9943) and signed build provenance are not built yet.",
      ),
    ],
    sources: [
      { label: msg("OpenSSF Scorecard"), url: "https://scorecard.dev/" },
      {
        label: msg("Scorecard checks explained"),
        url: "https://github.com/ossf/scorecard/blob/main/docs/checks.md",
      },
    ],
  },
  {
    id: "agent-security",
    title: msg("AI and agent security"),
    body: [
      msg(
        "The Trust & security part of a dossier has an AI and agent security panel. When the dossier opens, Omnivarus reads the repo's dependency list (GitHub's dependency graph), README, topics and whether a SECURITY.md exists at the root, in .github or in docs. If the repo has none, it checks the same three places in the owner's public .github repository, where GitHub lets an organisation or user keep one default policy for all their repos (LangChain does this), and says when the policy found is that owner-wide default. It only checks that the file exists, not what it says. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "The panel applies only to agent repos: a known agent framework or MCP SDK is a dependency (for example the MCP SDKs, LangChain and LangGraph, LlamaIndex, CrewAI, AutoGen, the OpenAI and Claude agent SDKs, the Vercel AI SDK, Mastra, Semantic Kernel, Pydantic AI, smolagents, Agno, Google ADK, Haystack or DSPy), and its README talks about agents, MCP or LLMs (so a big project that ships one small MCP tool is not counted), or the repo has a topic such as ai-agents, mcp-server or model-context-protocol. Other repos show that the panel does not apply.",
      ),
      msg(
        "It lists six safeguards: tool permissions, sandboxing, prompt-injection defence, audit trail, agent identity and auth, and human approval. Each uses the same evidence ladder as Q-Day. Implemented: a known library for it is a dependency, such as E2B or Daytona for sandboxing, Guardrails, NeMo Guardrails, LLM Guard or LlamaFirewall for prompt injection, or Langfuse or OpenTelemetry for audit trails. Mentioned: its words appear in the README prose or topics; code blocks, HTML and images are skipped. No evidence found: neither.",
      ),
      msg(
        "What it does not check: Omnivarus does not read source code, run the agent or test its defences, so nothing is ever marked Verified. Mentioned only means the README talks about it. Implemented means a library is installed, not that it is switched on or configured well. No evidence found means Omnivarus did not see it in the sources it reads. It is not a vulnerability finding and does not mean the safeguard is missing, because it may be built by hand or documented somewhere Omnivarus does not look. A count such as 0 of 6 is a count of evidence, not a risk score. Tool permissions, agent identity and human approval have no library list yet, so they can only reach Mentioned. Repos without a dependency graph on GitHub can only be detected by topics. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and it is not a security audit.",
      ),
    ],
    sources: [
      {
        label: msg("OWASP Top 10 for LLM Applications"),
        url: "https://genai.owasp.org/llm-top-10/",
      },
      {
        label: msg("Model Context Protocol: security best practices"),
        url: "https://modelcontextprotocol.io/specification/draft/basic/security_best_practices",
      },
    ],
  },
  {
    id: "dependency-safety",
    title: msg("Dependency safety"),
    body: [
      msg(
        "The Trust & security part of a dossier has a Dependency safety panel. When the dossier opens, Omnivarus asks GitHub for the repo's dependency list (its SBOM, built by GitHub from manifest and lock files on the default branch) and reads the root package.json and setup.py as text. Exact versions, up to the first 1,000, are sent to OSV, the free open-source vulnerability database run by Google. Nothing is installed or run. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "Four checks. Known vulnerabilities: how many exact versions have a published advisory in OSV. Known malicious packages: dependencies on OSV's malicious-packages list (MAL- entries). Install-time scripts: npm preinstall, install and postinstall scripts in the root package.json, or a custom install step (cmdclass) in setup.py; a script that downloads a file, contacts a web address, pipes into a shell, runs PowerShell or inline code, decodes hidden text or evaluates code is a pattern to review, and other scripts read Present, nothing risky seen. Lookalike names: the direct dependency names in the root package.json and requirements.txt (the names someone typed, not every package underneath), compared with a built-in list of about 300 widely used npm and PyPI packages; a name one letter, one swapped pair or one dash away is a pattern to review, a common way to trick people into installing the wrong package. Like every security finding on Omnivarus, the panel shows counts only: it never names the affected packages or quotes advisory text. Owners can see the details with GitHub's Dependabot alerts or OSV-Scanner.",
      ),
      msg(
        "An advisory or pattern is something to look at, not a confirmed problem. GitHub's list includes lock files from examples, tests and tooling, so a vulnerable version may never ship; an advisory may not apply to how the code uses the package; and a lookalike may be a real, separate package. Not seen means none showed up in what Omnivarus reads, never that the dependencies are safe. Not checked means GitHub's dependency list or OSV wasn't available.",
      ),
      msg(
        "What it does not check: version ranges without a lock file (only exact versions are sent), more than the first 1,000 exact versions, install scripts outside the root folder or inside dependencies, pyproject.toml build hooks, lookalikes among indirect dependencies or in pyproject.toml, scoped npm names (@scope/name), and ecosystems other than npm and PyPI for lookalikes. Omnivarus never opens or runs package code. A malicious package found here does not flag or hide the repo; the malware guard only does that from a full post-quantum scan. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and it is not a security audit.",
      ),
    ],
    sources: [
      { label: msg("OSV: open source vulnerability database"), url: "https://osv.dev/" },
      {
        label: msg("OpenSSF malicious-packages list"),
        url: "https://github.com/ossf/malicious-packages",
      },
      {
        label: msg("npm: lifecycle scripts"),
        url: "https://docs.npmjs.com/cli/v10/using-npm/scripts#life-cycle-scripts",
      },
      {
        label: msg("GitHub: exporting a software bill of materials"),
        url: "https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/exporting-a-software-bill-of-materials-for-your-repository",
      },
    ],
  },
  {
    id: "infra-safety",
    title: msg("Containers and infrastructure"),
    body: [
      msg(
        "The Trust & security part of a dossier has a Containers and infrastructure panel. When the dossier opens, Omnivarus uses the repo's file list (the same one the build and secrets panels read) to find Dockerfiles and Containerfiles, Docker Compose files, Kubernetes manifests and Helm templates that declare a workload (Pod, Deployment, StatefulSet, DaemonSet, ReplicaSet, Job, CronJob), and Terraform (.tf) files. Folders for tests, examples, samples, fixtures, demos and vendored code are left out, because they are often unsafe on purpose. At most 15 Dockerfiles, 10 Compose files, 25 Kubernetes files and 40 Terraform files are opened, as text from raw.githubusercontent.com. Nothing is built, run, planned or applied. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "Seven checks. Base images pinned: FROM lines pinned by digest (@sha256:) read Pinned, tags read Partly, and latest or no tag is a pattern to review; scratch and earlier build stages are skipped. Runs as a non-root user: the final stage of each Dockerfile sets USER to someone other than root. Risky build steps: curl or wget piped into a shell, ADD from a web address without --checksum, and chmod 777. Container privileges: privileged: true, the host's network, processes or IPC shared, the Docker socket mounted, allowPrivilegeEscalation: true, or all or SYS_ADMIN capabilities added, in Compose files and Kubernetes workloads. Open to the internet: AWS ingress rules, GCP firewalls or Azure inbound allow rules open to 0.0.0.0/0, databases with publicly_accessible = true, public-read bucket ACLs, public-access blocks turned off, and allUsers or allAuthenticatedUsers members. Encryption switched off: encrypted, storage_encrypted and similar set to false. Secrets written into infra files: a Dockerfile ENV or ARG, or a Terraform password, token or key setting, with a literal value that isn't a variable or an obvious placeholder, and AWS access key IDs. Counts only: the panel never names files, quotes lines or shows values. Owners can check the details with tools such as Trivy, Checkov or Hadolint.",
      ),
      msg(
        "A pattern is something to look at, not a confirmed problem. A web server or load balancer is meant to be open to the internet, a local-development Compose file may be privileged on purpose, a tag may be updated on purpose, and a value that looks like a secret may be a placeholder. Not seen means none showed up in what Omnivarus reads, never that the setup is safe.",
      ),
      msg(
        "What it does not check: Terraform modules from other repos and variables' real values, CloudFormation, Pulumi, Ansible and other tools, Helm values files, Kubernetes RBAC and network policies, images' own contents and known vulnerabilities inside them, files past the limits above, and anything in tests and examples. It is pattern matching on text, not a parser for every syntax, and it is not a security audit. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and never flags or hides a repo.",
      ),
    ],
    sources: [
      {
        label: msg("Docker: building best practices"),
        url: "https://docs.docker.com/build/building/best-practices/",
      },
      {
        label: msg("Kubernetes: Pod Security Standards"),
        url: "https://kubernetes.io/docs/concepts/security/pod-security-standards/",
      },
      { label: msg("CIS Benchmarks"), url: "https://www.cisecurity.org/cis-benchmarks" },
      {
        label: msg("Checkov policy index"),
        url: "https://www.checkov.io/5.Policy%20Index/all.html",
      },
    ],
  },
  {
    id: "cpp-safety",
    title: msg("C and C++ memory safety"),
    body: [
      msg(
        "The Trust & security part of a dossier has a C and C++ memory safety panel. It applies when a repo has at least 3 C or C++ source files (.c, .cc, .cpp, .cxx) outside tests, examples, vendored and generated code; other repos show one line saying it doesn't apply, and nothing is opened. When it applies, Omnivarus uses the repo's file list (the same one the build and infrastructure panels read) and opens, as text from raw.githubusercontent.com, up to 20 build files (CMake, Make, Autotools, Meson, Bazel, SCons, xmake, premake, Zig, Conan and vcpkg, shallowest first), up to 25 GitHub Actions workflows and up to 40 of the repo's own source files picked evenly across the tree. Nothing is compiled or run. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "Six checks. Sanitizers: -fsanitize=address, undefined, memory, thread, leak or hwaddress, or an ASan, UBSan, MSan or TSan switch, in a build file or workflow. Fuzzing: a fuzz, fuzzers, oss-fuzz or .clusterfuzzlite folder, a fuzz target file, LLVMFuzzerTestOneInput, or OSS-Fuzz, ClusterFuzzLite, AFL or honggfuzz in a workflow or build file. Static analysis: CodeQL set up for C or C++, or clang-tidy, cppcheck, the Clang analyzer (scan-build), Coverity, Infer, Flawfinder, PVS-Studio, CodeChecker, SonarCloud or Semgrep configured or run. Compiler hardening: which of seven options the build files set (stack protector, _FORTIFY_SOURCE, PIE, RELRO or immediate binding, control-flow protection, stack clash protection, standard-library assertions); 3 or more read Evidence found, 1 or 2 read Partly. Compiler warnings: -Wall with -Wextra or warnings as errors read Evidence found, fewer read Partly. Calls with no length limit: gets, strcpy, strcat and sprintf (and their wide and Windows forms) in the sampled files, with comments and quoted text skipped; any gets, or 1 or more per 1,000 lines, is a pattern to review, fewer read Partly.",
      ),
      msg(
        "No evidence found means Omnivarus didn't see the practice in the files it reads. Many projects are fuzzed from a separate repo or by OSS-Fuzz's own project files, get hardening options from the distro or toolchain that packages them, or run analysis outside GitHub Actions, so it is not a vulnerability finding. A counted call is not a confirmed bug either: strcpy into a buffer sized for it is safe. Counts only: the panel never names files, quotes lines or points to call sites. Owners can check the details with tools such as clang-tidy, cppcheck or CodeQL.",
      ),
      msg(
        "What it does not check: the compiled binaries and the flags they were really built with, compiler defaults, CI outside GitHub Actions, headers, files past the limits above, and anything in tests, examples or vendored code. It is pattern matching on text, not a compiler or an analyzer, and it is not a security audit. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and never flags or hides a repo.",
      ),
    ],
    sources: [
      {
        label: msg("OpenSSF: compiler options hardening guide for C and C++"),
        url: "https://best.openssf.org/Compiler-Hardening-Guides/Compiler-Options-Hardening-Guide-for-C-and-C++.html",
      },
      {
        label: msg("Clang: AddressSanitizer"),
        url: "https://clang.llvm.org/docs/AddressSanitizer.html",
      },
      { label: msg("OSS-Fuzz"), url: "https://google.github.io/oss-fuzz/" },
      {
        label: msg("SEI CERT C Coding Standard"),
        url: "https://wiki.sei.cmu.edu/confluence/display/c/SEI+CERT+C+Coding+Standard",
      },
    ],
  },
  {
    id: "adaptive-panels",
    title: msg("Built for this repo: adaptive panels"),
    body: [
      msg(
        "The safety panels on a dossier's Trust & security tab are ordered for the repo in front of you. When the tab opens, each panel reads the repo live as before, and a short block called Built for this repo lists the panels whose evidence was found, with what was found: for example 3 Dockerfiles, 87 C and C++ source files, 2 Android manifests, MCP in the dependency list, or a JSON Web Tokens library in the dependency list. Those panels come first. Supply chain, CI/CD and build integrity and secrets hygiene follow, because they apply to every repo. Panels that were checked and don't apply are grouped under one closed line, with what each one looked for; they only load if you open the group. A panel that couldn't be read stays in place instead of being hidden.",
      ),
      msg(
        "What turns a panel on: exact versions in GitHub's dependency list (Dependency safety); Dockerfiles, Compose files, Kubernetes workloads or Terraform files (Containers and infrastructure); 3 or more C or C++ source files (C and C++ memory safety); an Android manifest, Info.plist or entitlements file (Mobile app safety); an agent framework, MCP SDK or agent topic (AI and agent security); a passkey or WebAuthn library, passkeys in the README, or a token, OAuth or sign-in library (Identity and passkeys). Crypto libraries the Q-Day scanner knows add a link to Q-Day readiness rather than a passkey claim. The rules are the same ones the panels use, so the block and the panels never disagree.",
      ),
      msg(
        "Library families are named (such as JSON Web Tokens), never individual packages or file paths. The order is worked out in your browser from the panels' own answers and one extra read of the dependency list the panels already fetched; nothing is saved in the database. It changes the order once, after every panel has answered, never panel by panel. Not found doesn't mean safe: it only means Omnivarus didn't see it in the files it reads. The order never changes momentum, Early Signal, Called it or the Q-Day score, and never flags or hides a repo. Omnivarus does not yet record when a repo gains a new kind of code (such as adding an agent); that needs saved history and is not built.",
      ),
    ],
  },
  {
    id: "sector-coverage",
    title: msg("Coverage by sector"),
    body: [
      msg(
        "The safety checks on the Trust & security tab start with a Coverage for this sector block: one of three labels for the repo's sector, what goes deeper there, and the sector's main risks that no Omnivarus check reads. Deeper checks means at least one panel is built for the sector's main risk. Standard checks means the checks every repo gets fit the sector, but no panel is built for its main risk yet; an extra panel, listed under Also checks, covers part of it. Basic checks means the sector's main risk is something Omnivarus doesn't check yet. Every repo gets malware and adult-content flags, OpenSSF Scorecard, CI/CD and build integrity, secrets hygiene and dependency advisories from OSV, whatever its label.",
      ),
      msg(
        "Deeper checks (14): AI & Agents and Coding Agents (AI and agent security), LLMs and Data & Analytics (Model and data files), Observability (Containers and infrastructure), Python (install scripts in setup.py and PyPI lookalike names), TypeScript (npm install scripts and lookalike names), Cloud & Infra, DevOps and Self-hosted (Containers and infrastructure), Mobile (Mobile app safety), Systems (C and C++ memory safety), Supply Chain (the checks every repo gets are this sector's own subject) and Identity & Crypto (Identity and passkeys, and Q-Day readiness).",
      ),
      msg(
        "Standard checks (11): DevTools, Frameworks, Rust, Go, Cybersecurity, Databases, Frontend, GameDev, Creative Coding, AppSec & Scanners and Web3. Web3 gets Smart contract project hygiene, but stays standard on purpose: its main risk is the contracts themselves, and Omnivarus does no smart-contract audits. Some of these pick up a deeper panel when the repo's own files match, such as C and C++ memory safety for a C++ game engine or Containers and infrastructure for a database that ships Compose files, but none of those panels is built for the sector's main risk.",
      ),
      msg(
        "Basic checks (3): Formal Methods, Desktop Apps and Networking & VPN. Formal Methods' main risk is a proof that isn't really finished or sound, and Omnivarus doesn't check proofs: nothing is compiled or run through a proof checker. Desktop Apps' main risk is the app you download, and Omnivarus doesn't download, install or run it. Networking & VPN's main risk is what the tool does with the traffic it carries, and Omnivarus doesn't connect to or run it. LLMs and Data & Analytics moved up from basic on 24 Dec 2026 when the Model and data files panel arrived. A repo pulled in on demand that has no sector yet shows no label.",
      ),
      msg(
        "The labels are written by hand from what each panel reads, and each sector names what it doesn't check. A deeper panel still only shows when the repo's own files match it, so a label says what Omnivarus can look at for repos like this one, not what it found in this one. The label is the same for every repo in a sector, nothing is saved, and it never changes momentum, Early Signal, Called it or the Q-Day score, or flags or hides a repo. It is not a security audit, and a deeper label does not mean a repo is safer.",
      ),
    ],
  },
  {
    id: "mobile-safety",
    title: msg("Mobile app safety"),
    body: [
      msg(
        "The Trust & security part of a dossier has a Mobile app safety panel. It applies when a repo has its own AndroidManifest.xml, Info.plist or .entitlements file outside tests, examples, benchmarks, dependency folders (node_modules, Pods, Carthage, frameworks) and Android build variants other than src/main (debug, canary and similar); other repos show one line saying it doesn't apply, and nothing is opened. When it applies, Omnivarus uses the repo's file list (the same one the other file panels read) and opens, as text from raw.githubusercontent.com, up to 10 Android manifests, 5 network security configs, 12 Gradle files or version catalogs, 10 Info.plist files and 5 entitlements files, shallowest first. Nothing is built, installed or run. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        'Six checks. Plain http traffic: android:usesCleartextTraffic="true", a network security config whose base config permits cleartext, or NSAllowsArbitraryLoads in Info.plist is a pattern to review; cleartext allowed only for listed domains, or iOS exceptions for some domains, web content or media, reads Partly. Debug switches in release: android:debuggable="true" in a manifest or debuggable true in a Gradle release block is a pattern to review; a get-task-allow entitlement checked into the repo reads Partly. App data backup: allowBackup="false" or backup rules (dataExtractionRules or fullBackupContent) read Evidence found, allowBackup="true" with no rules reads Partly, and nothing set reads No evidence found, because Android allows backup by default. Open entry points: activities, services, receivers and providers with android:exported="true" and no permission, leaving out the launcher screen; any content provider is a pattern to review, other components read Partly. Release signed with the debug key: a Gradle release block using signingConfigs.debug is a pattern to review; one that names its own release key and falls back to the debug key only when that key is not set reads Partly. Android target API level: the highest number written in the manifests and Gradle files; 36 or higher reads Evidence found, 35 reads Partly, lower is a pattern to review, matching what Google Play has required for new apps and updates since 31 Aug 2026.',
      ),
      msg(
        "A pattern is not a confirmed problem: http is often allowed only for a local development server, an exported screen may be a deliberate share or deep-link target, and the React Native template signs release builds with the debug key until the owner adds their own. No evidence found means Omnivarus didn't see the setting in the files it reads: it may come from a build plugin, a variable, a build flavor or the store build. Counts only: the panel never names files, screens or components. Owners can check the details with tools such as Android Lint, MobSF or the OWASP MASVS checklist.",
      ),
      msg(
        "What it does not check: the built app (APK, AAB or IPA) and its merged manifest, code, libraries and permissions, components exported implicitly by an intent filter on older Android versions, settings held in variables or build flavors, Xcode build settings, iOS keychain and data protection classes, certificate pinning, and anything in tests, examples or dependencies. It is pattern matching on text, not a mobile security scanner, and it is not a security audit. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and never flags or hides a repo.",
      ),
    ],
    sources: [
      { label: msg("OWASP MASVS"), url: "https://mas.owasp.org/MASVS/" },
      {
        label: msg("Android: network security configuration"),
        url: "https://developer.android.com/privacy-and-security/security-config",
      },
      {
        label: msg("Android: security checklist"),
        url: "https://developer.android.com/privacy-and-security/security-tips",
      },
      {
        label: msg("Google Play: target API level requirements"),
        url: "https://support.google.com/googleplay/android-developer/answer/11926878",
      },
      {
        label: msg("Apple: NSAppTransportSecurity"),
        url: "https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity",
      },
    ],
  },
  {
    id: "model-safety",
    title: msg("Model and data files"),
    body: [
      msg(
        "The Trust & security part of a dossier has a Model and data files panel, built for the LLMs and Data & Analytics sectors. Many model and data formats are Python pickle underneath: .pkl, .pickle, .joblib, .dill, .sav, PyTorch .pt, .pth, .ckpt and pytorch_model.bin. Loading one runs any code its author put in it, so a model file from someone you don't trust is as risky as running their program. safetensors, ONNX, GGUF and TFLite hold numbers and can't run code when loaded.",
      ),
      msg(
        "It applies when the repo's file list, outside tests, dependencies and virtual environments, has a pickle-based or safer-format file or a notebook, or when its Python files import an ML or data library such as PyTorch, TensorFlow, scikit-learn, joblib, Transformers, NumPy or pandas. Omnivarus uses the shared file list and opens up to 30 Python files as text from raw.githubusercontent.com, names that look like loaders, models, inference or training first, then the shallowest. Nothing is downloaded, loaded or run. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "Five checks. Files that can run code when loaded: any pickle-based file is a pattern to review. Safer model formats: any safetensors, ONNX, GGUF or TFLite file reads Evidence found. Loaders that unpickle: pickle, cloudpickle, dill or joblib loads, pandas read_pickle, torch.load without weights_only=True and numpy load with allow_pickle=True are a pattern to review; torch.load with weights_only=True and nothing else reads Evidence found. Remote model code: trust_remote_code=True, which runs Python downloaded with a model from the Hugging Face Hub, is a pattern to review. Notebooks: counted and marked Read before running, since running a cell runs its code. Comments and docstrings are ignored.",
      ),
      msg(
        "A pattern is not a confirmed problem: a pickle file the project made itself is as safe as the project, and an unpickling call may only read the project's own files. What it does not check: what is inside a weight or data file, weights hosted outside the repo (such as on the Hugging Face Hub), Python files beyond the 30 read, loaders written another way, training data, and how a model behaves. It is pattern matching on file names and text, not a model scanner, and it is not a security audit. Counts only: files and lines are never named. Owners can scan model files with picklescan, ModelScan or fickling. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and never flags or hides a repo.",
      ),
    ],
    sources: [
      {
        label: msg("Python docs: pickle security warning"),
        url: "https://docs.python.org/3/library/pickle.html",
      },
      {
        label: msg("PyTorch: torch.load and weights_only"),
        url: "https://pytorch.org/docs/stable/generated/torch.load.html",
      },
      {
        label: msg("Hugging Face: pickle scanning"),
        url: "https://huggingface.co/docs/hub/security-pickle",
      },
    ],
  },
  {
    id: "contract-safety",
    title: msg("Smart contract project hygiene"),
    body: [
      msg(
        "The Trust & security part of a dossier has a Smart contract project hygiene panel for the Web3 sector. It is not a contract audit: Omnivarus never reads what a contract does and never says a contract is safe. It applies when the repo, outside dependencies, build output and examples, has Solidity, Vyper, Move or Cairo sources, or a Foundry, Hardhat, Truffle, Anchor, Move, Scarb, Brownie or Ape project file. It reads the shared file list and, only for those repos, up to 15 GitHub Actions workflows as text. Nothing is compiled, deployed or run. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "Four checks. Contract tests: Foundry .t.sol files and contract-language files in test folders, plus JavaScript, TypeScript, Rust or Python tests when a contract framework project file is present, read Evidence found. Analyzers and fuzzers set up: a Slither, Solhint, Echidna, Medusa, Aderyn, Halmos, Mythril or Certora config, or a workflow that runs one of them or the contract tests (forge test, anchor test, hardhat test), reads Evidence found. Audit report files: files in an audits folder or named audit read Files present, not verified, because Omnivarus can't check who wrote them, which version they cover or whether findings were fixed. Wallet key files checked in: Ethereum keystore files (UTC--…), Solana keypair JSON (id.json or names with keypair), and files named mnemonic or seed phrase are a pattern to review; the same files only inside test folders read Only in test folders, since they are usually throwaway keys for a local chain; templates and docs don't count. The Secrets hygiene panel already covers .env files and key bundles.",
      ),
      msg(
        "Web3 stays at Standard checks in Coverage for this sector on purpose: the panel shows signs of care, not proof, and the sector's main risk is the contracts themselves. What it does not check: contract logic, access control, upgrade and admin rights, oracles, deployed contracts and their verified source, whether a key file holds a real key, and anything in dependencies. Before trusting a contract with money, read a current audit from a firm you can check, for the exact deployed version. Counts only: files are never named. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and never flags or hides a repo.",
      ),
    ],
    sources: [
      { label: msg("Slither"), url: "https://github.com/crytic/slither" },
      {
        label: msg("Ethereum: smart contract security"),
        url: "https://ethereum.org/en/developers/docs/smart-contracts/security/",
      },
    ],
  },
  {
    id: "build-integrity",
    title: msg("CI/CD and build integrity"),
    body: [
      msg(
        "The Trust & security part of a dossier has a CI/CD and build integrity panel. When the dossier opens, Omnivarus lists the repo's files on its default branch, reads up to 25 GitHub Actions workflow files in .github/workflows, and reads the file names attached to the three most recent releases. Nothing is run. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "Five checks. Token permissions: every workflow says what its GitHub token may do, with a top-level permissions block or one on every job; write-all is a pattern to review. Pinned actions: third-party actions (not GitHub's own actions/ and github/) are pinned to a full 40-character commit, not a tag that can be moved. Fork pull requests: a workflow triggered by pull_request_target, which runs with the repo's secrets, checks out the pull request's own code (ref set to the pull request head); that is a pattern to review. Untrusted text in scripts: a run step pastes text anyone can write, such as a pull request title or body, an issue title or body, a comment, a commit message or a branch name, straight into the shell with ${{ }}; that is a pattern to review. Signed releases and provenance: recent releases carry signature or attestation files (.sig, .asc, .intoto.jsonl, .sigstore, .bundle, .minisig), or a workflow uses GitHub artifact attestations, the SLSA generator, Sigstore cosign, npm provenance, PyPI attestations or GPG signing.",
      ),
      msg(
        "Cloud identity is shown separately because it is only partly visible. Evidence found: deploy or publish steps use short-lived identity (OIDC), such as an AWS role, Google workload identity federation, Azure federated login, PyPI trusted publishing, npm provenance or a Vault JWT login. Pattern to review: steps use long-lived keys stored as secrets (for example AWS access keys, a Google service-account key, Azure credentials or a PyPI token). Partly: both. Doesn't apply: no cloud deploy or package publish step in the workflows.",
      ),
      msg(
        "Each check reads Evidence found, Partly, Pattern to review, No evidence found, Not seen (for risk patterns: none was seen) or Doesn't apply. Pattern to review is a known risky pattern in public files, not a confirmed vulnerability: the step may be safe in context. No evidence found means Omnivarus did not see the practice in the files it reads; it is not a vulnerability finding.",
      ),
      msg(
        "What it does not check: Omnivarus cannot see repository settings (the default token permission, protected environments, branch rules, required reviews), private workflows, other CI systems (GitLab CI, CircleCI, Buildkite, Jenkins), reusable workflows in other repos, or cloud accounts and the permissions of their roles and service accounts, so overprivileged cloud identities cannot be judged. Detection reads the YAML as text, so unusual layouts can be missed. Repos with more than 25 workflows are judged on the first 25. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and it is not a security audit.",
      ),
    ],
    sources: [
      {
        label: msg("GitHub: security hardening for GitHub Actions"),
        url: "https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions",
      },
      { label: msg("SLSA build provenance"), url: "https://slsa.dev/spec/v1.0/provenance" },
      {
        label: msg("GitHub: OpenID Connect in Actions"),
        url: "https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect",
      },
    ],
  },
  {
    id: "secrets-hygiene",
    title: msg("Secrets hygiene"),
    body: [
      msg(
        "The Trust & security part of a dossier has a Secrets hygiene panel, read from the same file list and workflow files as the CI/CD panel. Its evidence is thin on purpose: GitHub's own secret-scanning and push-protection alerts are private to a repo's owners, so Omnivarus cannot see whether a secret ever leaked.",
      ),
      msg(
        "Four checks. Secret scanning in CI: a workflow runs Gitleaks, TruffleHog, detect-secrets, GitGuardian (ggshield), secretlint or Talisman. Scanner before commit: .pre-commit-config.yaml uses one of those, or a scanner config file is in the repo (.gitleaks.toml, .secrets.baseline, .secretlintrc, .gitguardian.yaml, .talismanrc). Environment files kept out: .gitignore lists .env, and a .env.example (or .sample, .template) shows the settings without real values; one of the two reads Partly. Secret-prone files committed: files whose names often hold secrets are in the repo, outside test, fixture and example folders: .env files (.env, .env.local, .env.production and similar), private SSH keys (id_rsa, id_ed25519 and similar), key bundles (.p12, .pfx, .jks, .keystore), cloud credential files (credentials.json, service-account JSON), .pypirc, .netrc, .htpasswd and Terraform state.",
      ),
      msg(
        "Omnivarus never opens secret-prone files, never shows their paths and only shows how many of each kind it saw. A name is not a leak: the file may hold placeholders or keys that are public by design (for example a Supabase publishable key). Owners can check their own repo. No evidence found means Omnivarus did not see the practice in the files it reads; it is not a vulnerability finding.",
      ),
      msg(
        "What it does not check: file contents, git history (a secret deleted later is still in history), other branches, GitHub secret-scanning alerts, or secrets kept in CI settings. Very large repos may return only part of the file list, which the panel says. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and it is not a leak check or a security audit.",
      ),
    ],
    sources: [
      {
        label: msg("GitHub: about secret scanning"),
        url: "https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning",
      },
      {
        label: msg("OWASP Secrets Management Cheat Sheet"),
        url: "https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html",
      },
    ],
  },
  {
    id: "star-check",
    title: msg("Star check: who starred lately"),
    body: [
      msg(
        "The Star check panel in Trust & security looks at up to 100 of a repo's most recent stargazers and counts two kinds of account: new ones (under 30 days old on the day they starred) and empty ones (no public repos, no followers and following nobody). It also counts accounts GitHub no longer has. Shares are only shown once at least 10 stars are in the sample.",
      ),
      msg(
        "Where it comes from: GitHub's stargazer list is no longer open to apps, so the latest stars are read from the repo's public activity feed (its star events), and the accounts are looked up in one GitHub request. It is read when the dossier opens, kept in memory for six hours and never stored. The feed only reaches back about 90 days and 300 events, so a quiet repo may show few or none, and a very busy one only its last hours.",
      ),
      msg(
        "What it can't tell: it counts, it does not judge. Research on fake stars (such as the StarScout study) uses signals like these, but plenty of real people make an account to star one project, and GitHub has never said how it finds fake stars. No account is ever named. A high share is a reason to look closer, not proof, and the star check never changes momentum, Early Signal, labels, Calls or flags.",
      ),
    ],
  },
  {
    id: "identity-passkeys",
    title: msg("Identity and passkeys"),
    body: [
      msg(
        "The Trust & security part of a dossier has an Identity and passkeys panel. When the dossier opens, Omnivarus reads the repo's dependency list (GitHub's dependency graph), README and topics, the same read the AI and agent security panel uses. The answer is kept in memory for up to six hours and never saved in the database.",
      ),
      msg(
        "It uses the same four-step evidence ladder as Q-Day. Mentioned: the README prose or the topics name passkeys, WebAuthn, FIDO2, hardware security keys (YubiKey, U2F, CTAP) or phishing-resistant or passwordless sign-in; code blocks, HTML and images are skipped. Implemented: a known library is a dependency, for example SimpleWebAuthn, fido2-lib or @github/webauthn-json on npm, webauthn or fido2 on PyPI, go-webauthn, webauthn-rs, Yubico's java-webauthn-server, WebAuthn4J, the webauthn gem, web-auth/webauthn-lib or Fido2 for .NET, hardware-key libraries such as libfido2 bindings, or a passkey sign-in kit such as Hanko, Corbado, Passage or Bitwarden Passwordless. Verified and Adopted are always empty: Omnivarus has no independent test source (such as FIDO conformance results) and does not measure real-world use.",
      ),
      msg(
        "The panel lists three things separately: passkeys and WebAuthn, hardware security keys, and phishing-resistant sign-in services, each marked Implemented, Mentioned or No evidence found.",
      ),
      msg(
        "What it does not check: Omnivarus does not read source code, try to sign in, or test that a passkey flow is safe or even switched on. Mentioned only means the words appear. Implemented means a library is installed, not that it is used well or that passwords are turned off. No evidence found is not a fault or a vulnerability finding: most repositories are libraries or tools with no sign-in of their own, and a project that writes its own WebAuthn code will stay at Mentioned or No evidence found. Repos without a dependency graph on GitHub can only reach Mentioned. The panel never changes momentum, Early Signal, Called it or the Q-Day score, and it is not a security audit.",
      ),
    ],
    sources: [
      { label: msg("W3C Web Authentication (WebAuthn)"), url: "https://www.w3.org/TR/webauthn-3/" },
      { label: msg("FIDO Alliance: passkeys"), url: "https://fidoalliance.org/passkeys/" },
    ],
  },
  {
    id: "status",
    title: msg("Status page"),
    body: [
      msg(
        "The Status page (/status) shows whether omnivarus.dev is up and how many errors the site caught each day. Uptime comes from a Sentry check that loads the home page every five minutes from several regions; a check fails when the page doesn't answer in time. Errors are counted from the reports pages and our server send to Sentry, per UTC day, for the last 14 days.",
      ),
      msg(
        "It shows counts only. No error message, page address, account or anything about a visitor leaves Sentry for this page. The numbers refresh every five minutes, so a short outage can take a few minutes to show. If the page says live status isn't connected, the site itself is still answering.",
      ),
      msg(
        "Parts of Omnivarus lists when each of our own jobs last ran: the hourly star readings, Q-Day scans and the daily tamper-proof Calls file, read from tables anyone can already read. Running late means a job is behind its usual rhythm (readings over 2 hours old, scans over 6, the Calls file over 26); Stopped means far behind (6, 24 and 50 hours). GitHub API headroom is the share of our hourly GitHub allowance left across the limits we watch, never the raw counts; GitHub doesn't charge for reading it.",
      ),
      msg(
        "The daily bars cover the last 90 UTC days. A grey bar means no data: the check didn't exist yet or Sentry had nothing for that day. We never paint a day green we didn't measure. Answer time is how long the home page took to answer Sentry's checks from US regions over the last 24 hours, middle and slowest 5%; failed checks are left out. There is no incident history yet: that needs a place to store write-ups, which isn't built.",
      ),
    ],
  },
  {
    id: "when-something-fails",
    title: msg("When something fails"),
    body: [
      msg(
        "Three signals tell us something is wrong. Sentry raises an alarm on the hourly-jobs cron monitor when the malware-guard tick misses or fails twice in a row. The GitHub Actions smoke check loads the home page, Calls, Status, the sitemap and one public dossier every 30 minutes and emails the repository owner if a page is down or missing its usual text. The Status page (/status) shows whether the site is up and when the hourly star readings, Q-Day scans and the daily Calls fingerprint last ran.",
      ),
      msg(
        "Hourly jobs stopped. Open /status and read Parts of Omnivarus: readings older than usual, or Stopped, means the hourly schedule is behind. Check the Sentry hourly-jobs monitor and the latest tick errors. The readings still run in eight parts a few minutes apart, the guard has its own tick, and Early Signal still runs first on its tick. A visitor's tab only starts a fallback reading when data is over 65 minutes old. After the schedule is running again, wait for the next hour and confirm /status shows a fresh reading. Do not change scores, labels or flags to catch up.",
      ),
      msg(
        "Ledger fingerprint missed. The daily Calls fingerprint still publishes from the 01:00 UTC Workflow. If that run is skipped, the hourly backup on the malware-guard tick publishes the missing day from 02:00 UTC onward, and the next hour retries on its own. Check /calls/record and /status for today's fingerprint. If both the Workflow and the hourly backup missed, wait for the next guard tick after 02:00 UTC, or publish from the same repeat-safe job. Earlier daily files are never edited.",
      ),
      msg(
        "Bad deploy. If a publish broke the site, roll back in Lovable with version history to the last good publish, or revert the pull request on GitHub and publish that revert. Confirm with the smoke check pages and /status. Rolling back the site does not rewrite stored readings, Calls or fingerprints.",
      ),
      msg(
        "Lost site data. Once a week a GitHub Actions export saves the public Calls list and the published ledger fingerprints as a JSON artifact kept for 90 days. That export covers public Calls and ledger fingerprint data only. It is not a full database backup: star readings, snapshots, scans, watchlists, accounts and discussion posts are not in it. The daily fingerprint files on the calls-ledger branch stay the public Calls record. Restoring anything beyond that public Calls data needs the database host's own backups, which this export does not replace.",
      ),
    ],
  },
  {
    id: "changes",
    title: msg("Rule changes"),
    body: [
      msg(
        "Every change to a rule, threshold, filter or data source is listed with its date under Method changes on the Changelog page (/changelog#method), so you can tell which rules were in force when a number or a call was made.",
      ),
      msg(
        "To ask for a correction, a recheck of a malware flag or a removal, use the Takedown and corrections page (/takedown) or the Contact form with Correction or takedown picked. On a flagged repo's dossier, Report or appeal has a This flag looks wrong option that goes straight to the admin review queue. Flags are never removed for payment or on request alone.",
      ),
    ],
  },
  {
    id: "watchlist-export",
    title: "Watchlist export and import",
    body: [
      msg(
        "Export saves your watchlist and the builders you follow to a JSON file named firstblip-watchlist-YYYY-MM-DD.json. It holds only repository names (owner/name), builder logins and the export date: no email, no account id, no votes or posts. The file is made in your browser and never uploaded to Omnivarus.",
      ),
      msg(
        "Import reads a Omnivarus export, a JSON list of names, or a plain text or CSV file with one repository per line; github.com links and Omnivarus dossier links work too. Import only adds: nothing already saved is removed, duplicates are skipped, and lines that are not a repository name are skipped and counted. A file can be up to 200 KB with up to 500 entries.",
      ),
      msg(
        "Signed out, the list is saved on this device, which keeps up to 60 repos and 60 builders; anything over that is left out and counted. Signed in, imported items go to your account and show on every device.",
      ),
    ],
  },
  {
    id: "watchlist-changes",
    title: msg("Watchlist: since your last visit"),
    body: [
      msg(
        "The watchlist compares each repo's stars, momentum, signal label and Early Signal with the numbers this browser saw when you last pressed Mark all seen. On your first visit it quietly saves a starting point. The comparison runs in your browser; nothing about it is sent to Omnivarus.",
      ),
      msg(
        "Small moves are left out: momentum changes under 1 point and Early Signal changes under 5 points. A repo added since then shows as new on your list. Label changes come first, then the biggest movers. Repos Omnivarus does not track yet have no numbers to compare.",
      ),
      msg(
        "The starting point belongs to this browser, so a signed-in watchlist can show different changes on your phone and your laptop.",
      ),
      msg(
        "Watchlist alerts: when a watched repo's signal label changes (it reaches Breakout, gets malware-flagged, starts Climbing or Cooling), the Watchlist link in the menu shows a small number on every page, and the row is marked Alert and listed first. Star and momentum moves alone never raise an alert, and a repo you just added is not one. Mark all seen clears the number. Like the rest of this panel, alerts are worked out in your browser and kept there; there are no emails or push notifications yet, and the number only updates while Omnivarus is open.",
      ),
    ],
  },
  {
    id: "screener-export",
    title: msg("Screener CSV and saved views"),
    body: [
      msg(
        "Download CSV in the Screener saves the repos that match your current search, sector, language, sort and hide settings, in the same order, as a spreadsheet file. It holds up to the top 500 rows; narrow the filters to get a different set. Each row has the repo, its Omnivarus and GitHub links, sector, language, licence, stars, forks, star growth over 1h, 24h and 7d in percent with whether each was measured or estimated, momentum, stars per day, dates, whether the malware guard flagged it, and its description. Text that a spreadsheet could run as a formula starts with an apostrophe.",
      ),
      msg(
        "The file holds public stored readings only, the same numbers the Screener shows, and nothing about who watched or voted. Each address can download 30 files an hour. The link behind the button is /api/public/screener.csv with the Screener's own filters, so scripts can use it too.",
      ),
      msg(
        "Copy link copies a link to the exact filters and sort, starting from page 1. Save view keeps up to 12 filter sets as buttons above the results, named after their filters. Saved views stay in this browser only and are never sent to Omnivarus; remove one with its × button.",
      ),
    ],
  },
  {
    id: "compare-tray",
    title: msg("Compare tray and recently viewed"),
    body: [
      msg(
        "Add to compare on a dossier, a screener row or a repo card puts the repo in a tray at the bottom of the screen. It holds up to 4 repos; Compare now opens them side by side. Recently viewed keeps the last 10 dossiers you opened, on the home page and in the search palette (Ctrl+K or /).",
      ),
      msg(
        "Both are kept in this browser only, are never sent to Omnivarus, and can be cleared with their Clear button.",
      ),
    ],
  },
  {
    id: "feeds",
    title: msg("Feeds, sitemap and the app"),
    body: [
      msg(
        "Two RSS feeds follow Omnivarus without an account: the changelog (/feeds/changelog.xml) and calls (/feeds/calls.xml). The calls feed lists the 50 newest calls with their 7-day and 30-day results once they are in, and leaves out repos flagged since their call.",
      ),
      msg(
        "The sitemap (/sitemap.xml) is an index. It points at /sitemaps/pages.xml for public pages, sectors and Call receipts, and at /sitemaps/repos/1.xml onward for tracked repos, 1,000 per file, without flagged or likely adult-content repos. Sign-in, profile, watchlist and admin pages are left out.",
      ),
      msg(
        "Omnivarus can be installed as an app from your browser menu (Install app, or Add to Home Screen on iPhone). The app stores no repository data offline: without a connection it shows an offline page, and every number loads live when you are back.",
      ),
    ],
  },
  {
    id: "live-updates",
    title: msg("Live updates"),
    body: [
      msg(
        "While a page is open, Omnivarus keeps one websocket connection to its database host. When the hourly readings, the signal sweep or a Q-Day scan finish, or someone votes, watches a repo, posts in a discussion or upvotes a roadmap item, a short ping goes out and open pages load the new numbers without a reload. The dot in the top status strip breathes while connected and says Updated just now when new data lands.",
      ),
      msg(
        "What it doesn't do: a ping carries no numbers and nothing about anyone, only the kind of change (and the room name for a discussion post). Pages never show what a ping says; they reload their data from the database as usual, so a fake ping can at most cause an extra reload. Repository readings refresh at most once a minute per tab and community counts at most every 5 seconds. Signed-out votes and watches don't exist, so those pings come from signed-in members only. If the connection drops, pages fall back to their normal refresh, and a tab closes its connection two minutes after you switch away and catches up when you come back. Data is still only as fresh as the hourly readings.",
      ),
    ],
  },
  {
    id: "open-source",
    title: msg("Open source and contributing"),
    body: [
      msg(
        "The code is public at github.com/trippydevsolo-lgtm/omnivarus under AGPL-3.0. The home page's Build with us section shows the repo's stars, forks, open issues and contributors. Our server reads them from GitHub and keeps them for 10 minutes, so they can be up to 10 minutes behind; bots are left out of the contributor list. If GitHub doesn't answer, the numbers come from our last hourly reading of the repo and say so, and the contributor list links to GitHub instead.",
      ),
      msg(
        "To contribute, read CONTRIBUTING.md and agree to the Contributor License Agreement (CLA.md) in your first pull request. You keep the copyright in your work.",
      ),
    ],
  },
  {
    id: "legal",
    title: msg("Not advice, not an audit"),
    body: [
      msg(
        "Signals are not investment, hiring or technical advice, and scans are not security audits. Omnivarus is not affiliated with GitHub. The Terms, Privacy policy, Cookie policy and Disclaimer are linked in the footer of every page. Omnivarus is run by MA AMOD in South Africa, and the Terms are governed by South African law.",
      ),
    ],
  },
];

type Section = (typeof SECTIONS)[number];

const byId = new Map(SECTIONS.map((s) => [s.id, s]));
/** Every section id, for tests and the sitemap. */
export const DOCS_SECTION_IDS = SECTIONS.map((s) => s.id);
const listed = new Set(DOCS_TOPICS.flatMap((t) => t.ids));
const GROUPS: { slug: DocsTopic; title: string; text: string; sections: Section[] }[] =
  DOCS_TOPICS.map((t) => ({
    slug: t.slug,
    title: t.title,
    text: t.text,
    sections:
      t.slug === "more"
        ? SECTIONS.filter((s) => !listed.has(s.id))
        : t.ids.flatMap((id) => byId.get(id) ?? []),
  })).filter((g) => g.sections.length > 0);

/** First sentence of a section, shown under its heading while it is folded. */
const teaser = (s: Section, tr: (text: string) => string = (x) => x) => {
  const first = tr(s.body[0] ?? s.faq?.[0]?.[0] ?? "");
  const cut = first.search(/[.:](\s|$)/);
  const line = cut > 0 ? first.slice(0, cut + 1) : first;
  return line.length > 160 ? `${line.slice(0, 157)}…` : line;
};

/** Every section of every topic, each a link to its own sub-page. */
function Contents({ topic }: { topic: DocsTopic }) {
  const tr = useT();
  return (
    <div className="space-y-6">
      {GROUPS.map((g) => (
        <div key={g.slug}>
          <Link
            {...docsTopicTo(g.slug)}
            className={`label-mono inline-flex min-h-11 items-center hover:text-signal lg:min-h-0 ${g.slug === topic ? "text-signal" : "text-muted-foreground"}`}
          >
            {tr(g.title)}
          </Link>
          <ul className="space-y-1 lg:mt-2">
            {g.sections.map((s) => (
              <li key={s.id}>
                <Link
                  {...docsTo(s.id)}
                  className="block py-1 text-sm text-foreground/80 hover:text-signal lg:py-0.5"
                >
                  {tr(s.title)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Body({ s }: { s: Section }) {
  const tr = useT();
  return (
    <div className="pb-4">
      {s.body.map((p) => (
        <p key={p.slice(0, 24)} className="mt-3 leading-relaxed text-muted-foreground">
          {tr(p)}
        </p>
      ))}
      {s.faq ? (
        <dl className="mt-2">
          {s.faq.map(([q, a]) => (
            <div key={q} className="mt-5">
              <dt className="font-bold text-foreground">{tr(q)}</dt>
              <dd className="mt-1 leading-relaxed text-muted-foreground">{tr(a)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {s.sources ? (
        <ul className="mt-4 space-y-2 text-sm">
          {s.sources.map((src) => (
            <li key={src.url}>
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-signal underline underline-offset-4"
              >
                {tr(src.label)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {s.formula ? (
        <code className="mt-4 block overflow-x-auto border border-signal bg-surface p-4 font-mono text-sm text-signal">
          {s.formula}
        </code>
      ) : null}
      <p className="mt-5">
        <Link
          {...docsTo(s.id)}
          className="label-mono inline-flex min-h-6 items-center text-muted-foreground hover:text-signal"
        >
          # {tr("Link to this section")}
        </Link>
      </p>
    </div>
  );
}

const topicTitle = new Map(GROUPS.flatMap((g) => g.sections.map((x) => [x.id, g.title])));

/** One box that searches every section on every Docs page; results replace the page's sections. */
function DocsSearch({ q, setQ }: { q: string; setQ: (q: string) => void }) {
  const tr = useT();
  const id = useId();
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor={id} className="label-mono text-muted-foreground">
        {tr("Search all Docs")}
      </label>
      <input
        id={id}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={tr("e.g. momentum, grade, star check")}
        autoComplete="off"
        className="field mt-1 h-11 w-full px-3 font-mono text-sm"
      />
    </form>
  );
}

function DocsResults({ q, onPick }: { q: string; onPick: () => void }) {
  const tr = useT();
  const hits = useMemo(() => searchDocs(SECTIONS, q, tr), [q, tr]);
  return (
    <section aria-label={tr("Search results")} className="mt-8">
      <h2 className="label-mono text-muted-foreground" aria-live="polite">
        //{" "}
        {hits.length === 0
          ? tr("No sections match")
          : hits.length === 1
            ? tr("1 section matches")
            : tr("{n} sections match", { n: hits.length })}
      </h2>
      {hits.length === 0 ? (
        <p className="mt-4 text-muted-foreground">
          {tr("Try fewer or shorter words, or browse the contents.")}
        </p>
      ) : (
        <ol className="card mt-3 divide-y divide-border px-4 sm:px-5">
          {hits.map((h) => (
            <li key={h.id}>
              <Link {...docsTo(h.id)} onClick={onPick} className="group block py-4">
                <span className="label-mono text-muted-foreground">
                  {tr(topicTitle.get(h.id) ?? "")}
                </span>
                <span className="display-sm mt-1 block group-hover:text-signal">{h.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                  {h.snippet}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Old links such as /docs#api point at sections that now live on a sub-page: forward them. */
function useForwardOldAnchors(topic: DocsTopic) {
  const navigate = useNavigate();
  useEffect(() => {
    const check = () => {
      const id = hashId(window.location.hash);
      if (!id || !byId.has(id)) return;
      const owner = docsTopicOf(id);
      if (owner === topic) return;
      const to = docsTo(id);
      void navigate({ ...to, replace: true });
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [topic, navigate]);
}

export function DocsPage({ topic }: { topic: DocsTopic }) {
  const tr = useT();
  const [q, setQ] = useState("");
  const searching = q.trim().length > 1;
  useForwardOldAnchors(topic);
  const group = GROUPS.find((g) => g.slug === topic) ?? GROUPS[0]!;
  const tabs = GROUPS.map((g) => ({
    id: g.slug,
    label: tr(g.title),
    ...(g.slug === "start"
      ? { to: "/docs" }
      : { to: "/docs/$topic", params: { topic: g.slug as string } }),
  }));
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      {/* The title spans the page; the contents list starts level with the page tabs below it. */}
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            {topic === "start" ? (
              <span>{tr("Method")}</span>
            ) : (
              <Link to="/docs">{tr("Method")}</Link>
            )}
            {topic !== "start" ? <span>{tr(group.title)}</span> : null}
          </Breadcrumbs>
        }
        label={tr("Docs")}
        title={topic === "start" ? tr("Method") : tr(group.title)}
        intro={
          topic === "start"
            ? tr(
                "How Omnivarus turns raw GitHub activity into signals — and where those signals stop being reliable.",
              )
            : tr(group.text)
        }
      />
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label={tr("Docs contents")} className="hidden lg:block">
          <div className="sticky top-[calc(var(--header-h)+2rem)] max-h-[calc(100vh-var(--header-h)-4rem)] overflow-y-auto pr-2">
            <Contents topic={topic} />
          </div>
        </nav>
        <article className="min-w-0 max-w-4xl">
          <PageTabs label={tr("Docs pages")} tabs={tabs} current={topic} />
          {/* Search and Open all share one card above the sections, as the Call board's sort card does. */}
          <div className="card mt-6 gap-3 p-4">
            <DocsSearch q={q} setQ={setQ} />
            <div
              hidden={searching}
              className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-muted-foreground">
                {tr(
                  "{sections} sections on this page, {all} across the Docs. Each one is folded: open the ones you need or use Open all sections. The contents list every section on every page.",
                  { sections: group.sections.length, all: SECTIONS.length },
                )}
              </p>
              <div className="shrink-0">
                <OpenAll group="docs" />
              </div>
            </div>
          </div>
          {searching ? <DocsResults q={q.trim()} onPick={() => setQ("")} /> : null}
          <div hidden={searching}>
            <Fold
              summary={<span className="label-mono text-muted-foreground">{tr("Contents")}</span>}
              hint={tr("Every section on every Docs page")}
              className="mt-6 border-y border-border lg:hidden"
              bodyClassName="pb-6 pt-2"
            >
              <nav aria-label={tr("Docs contents")}>
                <Contents topic={topic} />
              </nav>
            </Fold>
            <section aria-label={tr(group.title)} className="mt-10">
              <h2 className="label-mono text-muted-foreground">// {tr(group.title)}</h2>
              <div className="card mt-3 divide-y divide-border px-4 sm:px-5">
                {group.sections.map((s) => (
                  <Fold
                    key={s.id}
                    id={s.id}
                    group="docs"
                    className="py-1"
                    summary={<h3 className="display-sm">{tr(s.title)}</h3>}
                    hint={teaser(s, tr)}
                  >
                    <Body s={s} />
                  </Fold>
                ))}
              </div>
            </section>
            {topic === "start" ? (
              <section aria-label={tr("Other Docs pages")} className="mt-12">
                <h2 className="label-mono text-muted-foreground">// {tr("Other Docs pages")}</h2>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                  {GROUPS.filter((g) => g.slug !== "start").map((g) => (
                    <NextCard
                      key={g.slug}
                      to="/docs/$topic"
                      params={{ topic: g.slug }}
                      label={tr("{n} sections", { n: g.sections.length })}
                      title={tr(g.title)}
                      text={tr(g.text)}
                    />
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </article>
      </div>
    </div>
  );
}

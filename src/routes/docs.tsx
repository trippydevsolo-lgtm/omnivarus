import { createFileRoute, Link } from "@tanstack/react-router";

import { Breadcrumbs, PageHeader } from "@/components/kit";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Methodology — how FirstBlip measures momentum" },
      {
        name: "description",
        content:
          "Data sources, snapshots, velocity and momentum formulas, signal labels and the limits of every FirstBlip metric.",
      },
      { property: "og:title", content: "Methodology — how FirstBlip measures momentum" },
      {
        property: "og:description",
        content: "Formulas, windows and honest uncertainty behind the radar.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Docs,
});

// Section ids are stable anchors: quick links across the app and info pop-ups point at them. Add ids, never rename one.
const SECTIONS: {
  id: string;
  title: string;
  body: string[];
  formula?: string;
  faq?: [string, string][];
}[] = [
  {
    id: "data-source",
    title: "Data source",
    body: [
      "All repository data comes from the official GitHub API. Each sweep searches a batch of the 23 sectors, alternating between fresh launches (created within the last year, over 250 stars) and established projects (over 2,000 stars, pushed within 30 days).",
      "This is a broad discovery catalogue, not every repository on GitHub. Any other public repository is fetched on demand when you open or compare it. Stored data stays available if GitHub is slow or unreachable.",
      "Only public repositories are tracked. A repository GitHub marks private is skipped by every sweep, by discovery and when a page is opened by name, and a tracked repository that turns private is removed with its readings, snapshots, scans and calls at the next hourly check.",
    ],
  },
  {
    id: "snapshots",
    title: "Snapshots",
    body: [
      "GitHub only reports a repository's current star count, not when each star happened. FirstBlip therefore records its own snapshot of stars and forks every time a repository is refreshed, at most once per 10 minutes, and keeps 30 days of history.",
      "The star chart on each dossier draws only these stored snapshots. Hover, tap or use the arrow keys to read one: its time, star count, change since the window began and change since the previous reading. Ranges longer than the readings so far are marked with a dot and the untracked stretch is hatched, never filled in.",
    ],
  },
  {
    id: "velocity",
    title: "Velocity %",
    body: [
      "Velocity over a window compares today's star count with the most recent snapshot taken at least that long ago.",
      "Until such a snapshot exists, a ≈ prefix marks an estimate from the lifetime star rate (window hours ÷ repository age). It is not observed growth, and no fake history is ever created. A repo with zero stars gets no estimate at all: its windows show warming up and its momentum counts as 0 until it gets a star or a real reading. The measured value replaces it automatically.",
    ],
    formula: "velocity_w = (stars_now − stars_snapshot(≤ t−w)) / stars_snapshot(≤ t−w) × 100",
  },
  {
    id: "momentum",
    title: "Momentum score",
    body: [
      "A weighted blend that rewards acceleration: short windows carry more weight so breakouts surface early. Estimates can contribute and are labelled. Momentum is not a percentage and not an investment recommendation.",
    ],
    formula: "momentum = 3·v_1h + 1.5·v_24h + 0.5·v_7d",
  },
  {
    id: "labels",
    title: "Signal labels",
    body: [
      "BREAKOUT: the measured velocity windows alone add up to 25 or more; windows that are still ≈ estimates count for nothing here, so a high score resting on estimates is Climbing at most. CLIMBING: momentum of 5 or more. STEADY: below 5. COOLING: a measured 24-hour window in which stars went down. Cooling is never assigned from an estimate. A repo with zero stars and no measured window has no growth evidence: it shows warming up instead of ≈ estimates, momentum 0 and Steady until it gets a star or a real reading. The four counts on the home page are taken across every tracked repo with these same rules and refresh every minute.",
    ],
  },
  {
    id: "early-signal",
    title: "Early Signal and calls",
    body: [
      "The Early Signal is a 0–100 score for how likely a repository is to break out next. It blends six signals: star acceleration (30 points: the last day's gain against a usual day, plus growth over the week), fork jumps (15), new contributors (15: authors whose first commit is under two weeks old), commit heartbeat (15), notable stargazers (15: recent stargazers with 1,000 or more followers) and Hacker News (10: points on stories linking to the repo, counted for less after two weeks).",
      "A signal with no evidence yet is left out rather than counted as zero, and the score is taken over the signals that do have evidence. Confidence says how much it rests on: half from how long the repo has been watched (full at 14 days), half from how many signals have evidence. The score stays “warming up” until a repository has 7 days of readings.",
      "When a repository reaches a score of 70 with confidence of 60 or more, FirstBlip logs a dated call on the Called it page and records the star count. Seven and thirty days later it records the star count again. A call is a hit when stars grew at least 10% in 7 days, or at least 25% in 30 days; otherwise it is a miss. Misses stay on the page. A repository is not called again within 30 days. Until the first call exists, the page counts down to the earliest possible call date and shows an example receipt, clearly marked as not a real call.",
      "Every tracked repository is re-read from GitHub about once an hour. Once a day a discovery sweep looks for newly created repositories already picking up stars, whatever their sector. Outside evidence (Hacker News, contributors, stargazers) is gathered for about ten repositories an hour, the most promising first, and refreshed every three days. The score is a signal, not advice.",
    ],
  },
  {
    id: "builder-ratio",
    title: "Builder ratio",
    body: [
      "Forks divided by stars. Stars are a lightweight save signal; forks indicate copying activity. Compare both as an audience-shape clue, not a verdict on production use.",
    ],
    formula: "builder_ratio = forks / stars × 100",
  },
  {
    id: "licenses",
    title: "License tiers",
    body: [
      "Each repository's declared SPDX identifier is grouped into Permissive, Weak copyleft, Strong copyleft, Source-available or Unspecified. This is a first pass, not legal advice.",
      "Unspecified covers two cases: no license file at all, or a file GitHub could not match to a standard license (GitHub reports this as NOASSERTION, often because extra text was added to a standard license). Read the file itself before reusing the code.",
      "Hourly readings refresh stars and forks only. The license is rechecked against GitHub when a dossier is opened: once a day, or at most once an hour while it reads as missing or unrecognised.",
    ],
  },
  {
    id: "dossier",
    title: "Repo dossier readings",
    body: [
      "Commits and maintainer concentration come from up to 100 of the latest default-branch commits in the last 90 days, so busy projects are a partial sample and bots are included. Star integrity counts three corroborating signals: a measured 24-hour star gain, at least one commit in 7 days, and a fork-to-star ratio of 2% or more. A low count is not evidence of manipulation.",
      "The heartbeat rule flags measured star growth of 10% over 7 days or 5% over 24 hours when nothing has been pushed for 90 days. Setup time, quick-launch commands and root checks are read from the files at the top of the repository; they are estimates, not tested installs, and subfolders are not scanned. Details refresh at most once a day.",
      "The anomaly radar raises review indicators, never verdicts: under 0.5% forks at 5,000+ stars; a measured 24-hour climb of 25% or more at 1,000+ stars; the heartbeat rule; 200+ stars in a day with no commits in a week; forks outgrowing stars by 50 or more in a day; and 5,000+ stars within 14 days of creation. Growth rules only use measured windows.",
    ],
  },
  {
    id: "post-quantum",
    title: "Post-quantum scanner",
    formula:
      "score = 100 − 20·vulnerable families − 5·classical libraries (max 20) + 25·ML-KEM + 25·ML-DSA + 10·PQC libraries (max 20)",
    body: [
      "A scan searches GitHub's code index for three quantum-vulnerable families (RSA, ECDSA / ECDH, Curve25519) and two post-quantum ones (ML-KEM / Kyber, ML-DSA / Dilithium), one algorithm name at a time, then matches the repository's dependency list against a list of known crypto libraries. The score is clamped to 0–100: 80 and above reads PQC-ready, 55 and above In transition, below that Not ready. With no public-key cryptography found there is no score.",
      "Other risks come from the repository's published security advisories, the OSV database for pinned dependency versions (up to 500), the presence of a security policy and the date of the last push. Matching is by name: tests, comments and documentation count as hits, vendored code and indirect use can be missed, and GitHub only indexes the default branch. It is a triage aid, not an audit. Reports are kept for 24 hours and scans are spaced out to stay within GitHub's search allowance.",
      "The scanner page guides you through four steps: pick a repo, scan it, read the report and share it. The example repos are only links; nothing is scanned until a signed-in visitor presses Run scan. The progress bar counts real seconds against the usual ten and never invents stages. A shared link always opens the latest report for that repository, so it can change after a rescan.",
    ],
  },
  {
    id: "our-own-encryption",
    title: "Is FirstBlip itself post-quantum safe?",
    body: [
      "Partly — and that is the honest answer for almost every site today. The connection between your browser and FirstBlip was checked on 14 December 2026 and negotiates TLS 1.3 with the hybrid X25519 + ML-KEM-768 key exchange when your browser supports it (current Chrome, Edge, Firefox and Safari do). That protects what you send and read here against the “record now, decrypt later” risk.",
      "What is not post-quantum yet: the certificate that proves the site is really FirstBlip is still signed with elliptic-curve keys, as public certificate authorities do not issue ML-DSA certificates yet. That matters only once a quantum computer exists, because a forged signature cannot be applied to the past.",
      "FirstBlip stores no secrets worth harvesting: no payment data, no private repository contents. A watchlist and public discussion posts are the most personal things kept.",
    ],
  },
  {
    id: "community",
    title: "Community",
    body: [
      "Every repository has a discussion and every sector has a room. Anyone can read; posting needs a sign-in, and you can delete your own posts. Community signals (Boost, Used in prod, Side project, Great docs, Setup friction) are self-reported by signed-in visitors — one per repository and kind per day, ten a day — and are shown as 7-day totals. They are opinions, never mixed into momentum.",
      "The Community page shows a live pulse: posts, people posting and active rooms in the last 24 hours, the busiest rooms and when each sector room last had a post. These are counted in your browser from the latest 200 posts, so on a busy day they can undercount. A post can be up to 1,000 characters, and deleting your own post asks you to confirm first.",
    ],
  },
  {
    id: "disclosure",
    title: "Security disclosure rule and malware guard",
    body: [
      'Disclosure rule: public pages show only a grade or a category for security findings, for example "Q-Day readiness 45" or "2 known-vulnerable dependencies". They never show file paths, exploit details, advisory text, affected package names or secrets, and FirstBlip does not store them. Full findings will later be visible only to verified repo owners. Secrets are never shown to anyone. Malware flags stay public, because they protect the people about to download something.',
      "The malware guard is described in its own section below.",
    ],
  },
  {
    id: "malware-guard",
    title: "Malware guard: what it checks and what it doesn't",
    body: [
      'The malware guard checks content and activity, never the country, language or name of a repo or its owner. It does not read or run the source code. Wording checks read the description, topics and README for offers of cracked software and key generators, game cheats, paid features for free, stealer or remote-access malware, and password-protected archive downloads; text that is clearly about detecting or analysing malware is left alone. Standard key-generation commands are exempt from the "keygen" wording: ssh-keygen, openssl genrsa / genpkey / ecparam / req, gpg --gen-key and --full-generate-key, age-keygen, wg genkey, keytool -genkeypair, puttygen and similarly named key tools (for example jwt-keygen or step-keygen).',
      "File checks look at the top level of near-empty repos (8 entries or fewer) for program files and installers (.exe, .scr, .msi), launcher scripts with no source (.bat, .cmd, .ps1, .vbs), archives, and pre-minified or obfuscated-looking scripts; FirstBlip cannot verify signatures and does not open the files. The activity check fires on 50 or more stars in a day on an owner account under 30 days old with 3 or fewer commits. The list check fires when a scan finds a dependency in the OSV malicious-packages list.",
      'Needs review: when README wording is the only check that fired and the repo is established, the repo is not flagged or hidden. It stays in every list and its dossier shows a "Needs review" notice instead. Established means all three: the owner account is at least a year old; there is a real history (more than 3 commits in the last 90 days, or the repo itself is at least a year old); and there is no program file or archive at the top level. Wording in the description or topics, a file check, the activity check or a malicious dependency always flags, established or not.',
      'A flagged repo is left out of the home page, the radar, sector tops and sector counts, builder pages and builder rankings, the builder graph, Compare suggestions, Called it and Early Signal, and the screener hides it unless you untick "Hide flagged repos". Its dossier shows a warning naming each check that fired. Wording in descriptions and topics is checked hourly for every repo; files, README and activity are checked when a dossier is opened, at most once a day. Every time a flag is set, cleared or changed to Needs review, the change and its reason are logged for admins.',
      "Anyone signed in can report a repo; reports are reviewed by hand by an admin and do not flag a repo on their own. This is a warning system, not a guarantee: a flag is not proof of malware, checks can be wrong in both directions, and a repo with no flag is not proven safe.",
    ],
  },
  {
    id: "adult-content",
    title: "Adult-content filter",
    body: [
      'Lists hide repos about adult content by default: the home page, the screener, sector tops, Early Signal, Hacker News mentions, new discoveries, dossier alternatives and builder pages. Untick "Hide adult content" in the screener to see them. A dossier opened by its address still shows. Called it keeps every call, including any made for an adult repo, because calls are never edited or removed.',
      'The filter is rule-based, like the malware guard, and never reads code. It matches adult words in a repo\'s name or description (such as porn, hentai, NSFW, nudity, OnlyFans, "for adults" in English, French or Spanish, or promo wording like "hot AI photos" or "uncensored for 18+") and exact GitHub topics such as nsfw, hentai, adult-content, uncensored-ai-image-video-generator, hentai2read and ai-futa-generator. A repo that is only about uncensored text models stays listed. Words that only contain a term, like Sussex, don\'t match. Repos about blocking or detecting adult content, such as porn-filter hosts lists and NSFW detectors, stay listed.',
      "It is a filter, not a safety or content rating. It can miss adult repos that use other words, and it can hide a repo that only mentions one of the terms.",
    ],
  },
  {
    id: "warming",
    title: "Warming up and ≈ estimates",
    body: [
      'FirstBlip only calls a number measured when it took the readings itself. "Warming up" means there are not enough readings yet: a 24-hour window needs a reading at least a day old, the Early Signal needs 7 days, and hit rates need calls that are 7 or 30 days old. A warming number is never shown as 0 or 0%.',
      "A ≈ prefix marks an estimate worked out from a repo's lifetime star rate. It is not observed growth. Estimates never earn a Breakout label, never count as Cooling and are replaced by the measured value as soon as one exists. In the screener, in both list and grid view, windows that are not measured yet read “warming” instead of showing the estimate.",
    ],
  },
  {
    id: "roadmap",
    title: "Roadmap and community requests",
    body: [
      "The Roadmap page has three parts. The main roadmap lists what FirstBlip is building by phase, each item marked Shipped, In progress or Planned. The future roadmap lists ideas that would need funding and a team; they are ideas, not promises, and none has a date. Community requested lists features suggested by signed-in visitors. Anyone signed in can upvote a roadmap item or a request; pages show vote totals only, never who voted or who suggested something.",
      "Every suggestion is checked automatically before it is saved. The check is plain rule-based matching on keywords and shared words; no AI reads it. If it matches something already on a roadmap, you are shown that item and can upvote it instead. If it shares 60% or more of its words with an existing request, your suggestion becomes an upvote on that one. It is blocked, with the reason shown, if it is empty, too short, only links, has more than 2 links, repeats something you already sent that day, is your fourth suggestion in a day, or breaks a house rule: no paid rankings or paid call placement, no removing or hiding malware flags, no exposing security details or secrets, nothing that targets a country or a group of people.",
      "A suggestion that passes is shown publicly at once only if your account is at least 7 days old and has had no rejected posts. Otherwise it waits for an admin, and until then only you can see it. Admins can approve, reject, remove or mark any request Planned or Shipped, and every automatic decision and admin change is logged with its reason for admins. What the check does not do: it cannot understand meaning, so it can miss a duplicate worded very differently or wrongly match one that only shares words, which is why admins can always overrule it. A request being listed, upvoted or marked Planned is not a promise that it will be built.",
    ],
  },
  {
    id: "faq",
    title: "Quick answers",
    body: [],
    faq: [
      [
        "Does the malware guard scan the code?",
        "Not yet. It checks wording, top-level file names on near-empty repos, activity spikes on new accounts, and known malicious dependencies (OSV). It does not read or run the source code.",
      ],
      [
        'What does "Needs review" mean on a repo?',
        "One README wording check matched and nothing else did, on an established repo. The repo is not flagged and stays listed; the notice only asks you to look before downloading.",
      ],
      [
        "A README mentions ssh-keygen. Will that flag the repo?",
        'No. Standard key-generation commands such as ssh-keygen, openssl genrsa and gpg --gen-key are exempt from the "keygen" wording check.',
      ],
      [
        "Why is a repo missing from the screener or the rankings?",
        'It may be flagged by the malware guard. Untick "Hide flagged repos" in the screener to see flagged repos. Adult-content repos are hidden by default too; untick "Hide adult content" to see them. Private repositories are never listed at all.',
      ],
      [
        "Why don't I see NSFW or adult repos?",
        'Lists hide them by default with a rule-based word and topic filter. Untick "Hide adult content" in the screener to see them. The filter can miss some adult repos and can hide a repo that only mentions a term.',
      ],
      [
        "Does no flag mean a repo is safe?",
        "No. The guard is a warning system with narrow checks. A repo with no flag is not proven safe, and a flag is not proof of malware.",
      ],
      [
        "Is the Early Signal a prediction I can rely on?",
        'No. It is a 0–100 score built from six public signals, shown with its confidence. It is a signal, not advice, and it stays "warming up" until a repo has 7 days of readings.',
      ],
      [
        "Why is nothing labelled Breakout?",
        "Breakout needs measured growth: the measured velocity windows alone must add up to 25 or more. Estimates count for nothing, so Breakout can be 0 while readings build up.",
      ],
      [
        'What does "Warming up" or ≈ mean next to a number?',
        "Warming up means FirstBlip does not have enough of its own readings yet. ≈ marks an estimate from the lifetime star rate, not observed growth. Neither is ever shown as a velocity of 0. A repo with zero stars and no readings has a momentum of 0, because there is no growth to estimate.",
      ],
      [
        "Is the Called it hit rate cherry-picked?",
        "No. Every call is logged with its date when it is made and is never edited or removed; misses stay next to hits. The rate only counts calls old enough to check, and the number of checked calls is shown with it. A small number of calls says little.",
      ],
      [
        "Is a Q-Day readiness score a security audit?",
        "No. It is a first-pass reading: the scanner matches algorithm names in public code and dependency lists. It cannot tell how an algorithm is used, and tests, comments and documentation count as matches.",
      ],
      [
        "Does the post-quantum scanner show where the problems are?",
        "No. Public pages show a grade and counts only, never file paths, package names or advisory text. Full findings are planned for verified repo owners.",
      ],
      [
        "Why does a builder have two follower numbers?",
        '"Follows on FirstBlip" counts signed-in FirstBlip members who follow the builder here. "GitHub followers" is read from GitHub. Followers trending uses only the first; follows saved on a device while signed out are not counted.',
      ],
      [
        "How do I move my watchlist to another device?",
        "Open Watchlist, press Export, then Import that file on the other device. Or sign in on both: a signed-in watchlist follows your account. Import only adds and never removes anything.",
      ],
      [
        "Why does my watchlist show different changes on another device?",
        '"Since your last visit" is worked out in each browser from the numbers that browser last saw, so each device has its own starting point. Press Mark all seen to reset it on that device.',
      ],
      [
        "Is my compare tray or recently viewed list saved to my account?",
        "No. Both stay in this browser only and are never sent to FirstBlip. Use Clear to empty them.",
      ],
      [
        "Can FirstBlip show my private repository?",
        "No. Only repositories GitHub marks public are stored or shown, and a tracked repo that turns private is removed at the next hourly check.",
      ],
      [
        'Why did my suggestion say "Already planned"?',
        "Its words matched an item on the main or future roadmap. Upvote that item instead; if the match is wrong, reword the title to say what is different.",
      ],
      [
        "Why can't I see my suggestion on the Roadmap page?",
        'New accounts (under 7 days) and accounts with a rejected post go to the admin queue first. You can see it under "Your suggestions" while it waits.',
      ],
      [
        "Why was my suggestion blocked?",
        "The reason is shown when it happens: more than 2 links, links only, too short, a repeat, a fourth suggestion in a day, or a house-rule conflict. A suggestion sharing 60% or more of its words with an existing request becomes an upvote instead.",
      ],
      [
        "Do the label counts on the home page cover every repo?",
        "Yes. Breakout, Climbing, Steady and Cooling are counted across every tracked repo that is not flagged, with the same rules as the badges, and refresh every minute.",
      ],
    ],
  },
  {
    id: "limitations",
    title: "Limitations",
    body: [
      "Stars can be bought or botted; the malware guard catches only the narrow spike pattern described above. A repository is refreshed when its sector comes around, so short windows can lag by up to an hour. Sector assignment follows the search that first found the repository. A missing license declaration is not permission to reuse code, and dependencies may carry separate terms.",
      "FirstBlip is independent and not affiliated with or endorsed by GitHub.",
    ],
  },
  {
    id: "called-it",
    title: "Called it: the track record",
    body: [
      "When a repo reaches an Early Signal score of 70 with confidence 60 or more, and has 7 days of readings, FirstBlip logs a dated call. Seven and thirty days later it records what happened.",
      "A call is a hit when stars grew at least 10% in 7 days or 25% in 30 days. Calls are never edited or removed, so misses stay visible next to hits.",
    ],
  },
  {
    id: "compare",
    title: "Compare",
    body: [
      "Compare takes up to four repos and shows them side by side: stars, growth, forks, commits, license, post-quantum reading, setup readiness, languages, community signals and Early Signal.",
      "Verdicts are written by fixed rules from those numbers, not by an AI model. Speed verdicts and the chart stay warming up until there is a day of readings.",
    ],
  },
  {
    id: "builders",
    title: "Builders, moves and the graph",
    body: [
      "A builder profile shows their tracked repos, tracked stars, sectors, launches in the last 90 days, the other tracked repos they commit to, who they build with, and the hit rate of calls made on their repos.",
      "A builder is rising when their newest repo gains stars at least 2× faster than the middle of their older tracked repos, at 3 or more stars a day, with at least two older repos to compare.",
      "A builder move is flagged when someone with 1,000+ followers starts a repo under 30 days old, or makes their first commits to an existing repo within the last 14 days. Moves count toward that repo's Early Signal, in the notable-builders part.",
      "The builder graph links builders to the repos they committed to in the last 90 days. FirstBlip reads commits for a few repos every hour, so the graph fills in over days.",
      "Followers trending is a tab on the Builders page. It ranks builders by follows made on FirstBlip while signed in: new follows in the last 7 days first, then total follows. Only totals are shown, never who follows whom. A builder's GitHub follower count is a separate number, shown on their page and labelled GitHub followers.",
      "The Builders page has a Table view and a Cards view (phones always show cards). A card's \"vs top 10%\" bar is that builder's combined momentum as a percent of the top-10% mark on the same list (the 90th percentile), capped at 100%, so the top 10% all show a full bar. FirstBlip uses that mark rather than #1 so one runaway repo can't shrink every other bar to nothing. It compares positions on this list only: it is not a quality score, and it moves every hour as readings change.",
    ],
  },
  {
    id: "qday",
    title: "Q-Day readiness",
    body: [
      "The Q-Day leaderboard runs the post-quantum scanner over a hand-picked list of widely used crypto, auth and infrastructure libraries, one library every ten minutes, and reads each again weekly.",
      "Language and category averages appear once three libraries in the group have a score. Libraries where no public-key cryptography was found get no score and are left out of averages.",
      "Every score is a first-pass reading, not a security audit: the scanner matches algorithm names in public code and dependency lists and cannot judge how they are used.",
    ],
  },
  {
    id: "changes",
    title: "Rule changes",
    body: [
      "Every change to a rule, threshold, filter or data source is listed with its date under Method changes on the Changelog page (/changelog#method), so you can tell which rules were in force when a number or a call was made.",
      "To ask for a correction, a recheck of a malware flag or a removal, use the Takedown and corrections page (/takedown). Flags are never removed for payment or on request alone.",
    ],
  },
  {
    id: "watchlist-export",
    title: "Watchlist export and import",
    body: [
      "Export saves your watchlist and the builders you follow to a JSON file named firstblip-watchlist-YYYY-MM-DD.json. It holds only repository names (owner/name), builder logins and the export date: no email, no account id, no votes or posts. The file is made in your browser and never uploaded to FirstBlip.",
      "Import reads a FirstBlip export, a JSON list of names, or a plain text or CSV file with one repository per line; github.com links and FirstBlip dossier links work too. Import only adds: nothing already saved is removed, duplicates are skipped, and lines that are not a repository name are skipped and counted. A file can be up to 200 KB with up to 500 entries.",
      "Signed out, the list is saved on this device, which keeps up to 60 repos and 60 builders; anything over that is left out and counted. Signed in, imported items go to your account and show on every device.",
    ],
  },
  {
    id: "watchlist-changes",
    title: "Watchlist: since your last visit",
    body: [
      "The watchlist compares each repo's stars, momentum, signal label and Early Signal with the numbers this browser saw when you last pressed Mark all seen. On your first visit it quietly saves a starting point. The comparison runs in your browser; nothing about it is sent to FirstBlip.",
      "Small moves are left out: momentum changes under 1 point and Early Signal changes under 5 points. A repo added since then shows as new on your list. Label changes come first, then the biggest movers. Repos FirstBlip does not track yet have no numbers to compare.",
      "The starting point belongs to this browser, so a signed-in watchlist can show different changes on your phone and your laptop.",
    ],
  },
  {
    id: "compare-tray",
    title: "Compare tray and recently viewed",
    body: [
      "Add to compare on a dossier, a screener row or a repo card puts the repo in a tray at the bottom of the screen. It holds up to 4 repos; Compare now opens them side by side. Recently viewed keeps the last 10 dossiers you opened, on the home page and in the search palette (Ctrl+K or /).",
      "Both are kept in this browser only, are never sent to FirstBlip, and can be cleared with their Clear button.",
    ],
  },
  {
    id: "feeds",
    title: "Feeds, sitemap and the app",
    body: [
      "Two RSS feeds follow FirstBlip without an account: the changelog (/feeds/changelog.xml) and calls (/feeds/calls.xml). The calls feed lists the 50 newest calls with their 7-day and 30-day results once they are in, and leaves out repos flagged since their call.",
      "The sitemap (/sitemap.xml) lists public pages, sectors and up to 2,000 tracked repos by momentum, without flagged or likely adult-content repos. Sign-in, profile, watchlist and admin pages are left out.",
      "FirstBlip can be installed as an app from your browser menu (Install app, or Add to Home Screen on iPhone). The app stores no repository data offline: without a connection it shows an offline page, and every number loads live when you are back.",
    ],
  },
  {
    id: "legal",
    title: "Not advice, not an audit",
    body: [
      "Signals are not investment, hiring or technical advice, and scans are not security audits. FirstBlip is not affiliated with GitHub. The Terms, Privacy policy, Cookie policy and Disclaimer are linked in the footer of every page.",
    ],
  },
];

function Docs() {
  return (
    <div className="mx-auto grid grid-cols-1 max-w-[100rem] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav aria-label="Sections" className="hidden lg:block">
        <ul className="sticky top-[calc(var(--header-h)+2rem)] space-y-2">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="label-mono text-foreground/80 hover:text-signal">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <article className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <span>Method</span>
            </Breadcrumbs>
          }
          label="Docs"
          title="Method"
          intro="How FirstBlip turns raw GitHub activity into signals — and where those signals stop being reliable."
        />
        {SECTIONS.map((s) => (
          <section
            key={s.id}
            id={s.id}
            className="mt-12 scroll-mt-[calc(var(--header-h)+2rem)] border-t border-border pt-8"
          >
            <h2 className="font-display text-2xl font-bold">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p.slice(0, 24)} className="mt-4 leading-relaxed text-muted-foreground">
                {p}
              </p>
            ))}
            {s.faq ? (
              <dl className="mt-2">
                {s.faq.map(([q, a]) => (
                  <div key={q} className="mt-5">
                    <dt className="font-bold text-foreground">{q}</dt>
                    <dd className="mt-1 leading-relaxed text-muted-foreground">{a}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {s.formula ? (
              <code className="mt-4 block overflow-x-auto border border-signal bg-surface p-4 font-mono text-sm text-signal">
                {s.formula}
              </code>
            ) : null}
          </section>
        ))}
      </article>
    </div>
  );
}

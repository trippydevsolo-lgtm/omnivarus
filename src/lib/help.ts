// Quick answers shared by the Method page (#faq) and the newbie helper.
// Plain data and rule-based matching only: no AI reads a question and nothing typed is sent anywhere.
// Each answer must match the rule it describes; change both together and log it in changelog.ts.
import { GLOSSARY } from "@/lib/glossary";
import { msg } from "@/i18n/messages";

export type HelpEntry = {
  q: string;
  a: string;
  /** Stable Method page anchor (#id) that explains it in full. */
  anchor: string;
  /** Route prefixes where this answer is suggested first. "/" means the home page only. */
  pages: string[];
};

export const FAQ: HelpEntry[] = [
  {
    q: msg("Is the history backed up?"),
    a: msg(
      "Yes. Once a week the long-term history (daily star counts, Early Signal history, Calls, sector history and evidence history) is copied to a private Google Drive folder and checked against the database. Hourly readings are not included, and the newest copy can be up to a week old.",
    ),
    anchor: "backups",
    pages: ["/status"],
  },
  {
    q: msg("Is Omnivarus down, or is it just me?"),
    a: msg(
      "The Status page shows live uptime from a check every five minutes and how many errors the site caught each day. Counts only, no error details.",
    ),
    anchor: "status",
    pages: ["/status", "/contact"],
  },
  {
    q: msg("A repo I own was flagged by mistake. What do I do?"),
    a: msg(
      "Sign in, open its dossier, press Report or appeal and pick This flag looks wrong. It goes to an admin by hand. A flag is cleared when the check that matched was wrong, never on request alone.",
    ),
    anchor: "malware-guard",
    pages: ["/repo", "/takedown"],
  },
  {
    q: msg("Can I put Omnivarus numbers in my README or my own app?"),
    a: msg(
      "Yes, for free. Every dossier's Badges and embeds panel gives a badge, a card picture or a widget to copy, and the public API at /api/public/v1 returns the same numbers as JSON with no key. Both use stored readings, so they can be a few minutes behind.",
    ),
    anchor: "api",
    pages: ["/repo", "/docs"],
  },
  {
    q: msg("Where did the rest of the page go?"),
    a: msg(
      "Long pages are folded and paged, not cut. Tap a section heading to open it, or use Open all sections. Lists come 25 to a page (12 for scanner reports) with Prev, Next and a page box, and Show all opens the full Builder graph lists.",
    ),
    anchor: "page-layout",
    pages: ["/docs", "/repo", "/changelog", "/roadmap", "/graph", "/qday", "/scanner", "/authors"],
  },
  {
    q: msg("Is this the same site as FirstBlip?"),
    a: msg(
      "Yes. FirstBlip was renamed Omnivarus on 19 December 2026. Same address, same data and rules; your calls, watchlists and follows carry over.",
    ),
    anchor: "name",
    pages: ["/"],
  },
  {
    q: msg("How does Translate on a dossier or a post work, and where does the text go?"),
    a: msg(
      "Where your browser can translate on the device, the text never leaves it. Otherwise the button offers a link to Google Translate, and the text is sent to Google only if you open that link. Translations are machine-made and can be wrong.",
    ),
    anchor: "translate",
    pages: ["/repo"],
  },
  {
    q: msg("Can I get alerts in Discord?"),
    a: msg(
      "Yes: join the Omnivarus Discord. #call-alerts posts new Calls and their 7-day and 30-day grades, and #breakouts-alerts posts repos that newly reach Breakout on measured growth, each at most hourly. Alerts for your own watchlist show as a number on the Watchlist link instead. See Docs, Discord alerts.",
    ),
    anchor: "discord-alerts",
    pages: ["/calls", "/screener"],
  },
  {
    q: msg("Why does my shared link show old numbers?"),
    a: msg(
      "Discord, X, WhatsApp and other apps keep their own copy of a link's preview picture, often for days. The page itself always shows the latest readings. Pictures only use stored, measured numbers, so a new repo reads Warming up.",
    ),
    anchor: "share-images",
    pages: ["/repo", "/calls"],
  },
  {
    q: msg("Why is a builder missing from the Builders page?"),
    a: msg(
      "Builders are ranked only on repos the Screener shows by default. Repos flagged by the malware guard or matched by the adult-content filter are not counted, and a builder with no remaining repos drops off.",
    ),
    anchor: "builders",
    pages: ["/authors", "/author"],
  },
  {
    q: msg("Why do numbers change without me reloading?"),
    a: msg(
      "Live updates: open pages keep a websocket connection and reload their numbers when new readings, votes, watches or posts come in. The connection carries no personal data, only a note that something changed. Readings still arrive hourly.",
    ),
    anchor: "live-updates",
    pages: ["/", "/screener", "/repo", "/community", "/roadmap"],
  },
  {
    q: msg("How can I contribute to Omnivarus?"),
    a: msg(
      "The code is on GitHub under AGPL-3.0. Start with a good first issue, report a bug, suggest a feature on the Roadmap or fix the docs. Pull requests need the CLA, agreed with one tick box. The home page's Build with us section has every link.",
    ),
    anchor: "open-source",
    pages: ["/", "/roadmap"],
  },
  {
    q: msg("Can I use Omnivarus in my language?"),
    a: msg(
      "Yes. Pick one of 12 languages in the header menu and the site switches in place. The translations are made by free open-source models, not a translator, so wording can be clumsy, and anything not translated shows in English. The English Terms and Privacy policy are the ones that count. For other languages, More languages opens the page through Google Translate.",
    ),
    anchor: "translate",
    pages: ["/", "/screener", "/repo"],
  },
  {
    q: msg("Does Omnivarus use cookies?"),
    a: msg(
      "No tracking or advertising cookies. Only what the site needs: one hosting cookie, a language cookie if you pick a language, your watchlist and sign-in in browser storage, and the note that you closed the cookie notice. The Cookie policy lists everything.",
    ),
    anchor: "legal",
    pages: ["/"],
  },
  {
    q: msg("Which name shows on my discussion posts?"),
    a: msg(
      "The name from your Google or GitHub sign-in, and the picture from Google. A GitHub name is fetched by the Omnivarus server from the sign-in service after you sign in with GitHub, so sign in again if you still show as Member plus a short code. Your email is never used. You can post 5 times a minute and 30 times a day.",
    ),
    anchor: "community",
    pages: ["/community", "/profile"],
  },
  {
    q: msg("What does a repo's watch count include?"),
    a: msg(
      "Only signed-in members who added the repo to their watchlist. Watchlists saved on a device while signed out are never counted, and nobody can see who is watching. Community signal totals cover the last 7 days.",
    ),
    anchor: "community",
    pages: ["/screener", "/watchlist"],
  },
  {
    q: msg("Why does the Supply chain panel mention a previous repo name?"),
    a: msg(
      "OpenSSF Scorecard still files that repo under an earlier name. Omnivarus uses the earlier name only when GitHub redirects it to the same repository, and says so in the panel.",
    ),
    anchor: "supply-chain",
    pages: ["/repo"],
  },
  {
    q: msg("Does the malware guard scan the code?"),
    a: msg(
      "Not yet. It checks wording, top-level file names on near-empty repos, activity spikes on new accounts, and known malicious dependencies (OSV). It does not read or run the source code.",
    ),
    anchor: "malware-guard",
    pages: ["/screener", "/repo"],
  },
  {
    q: 'What does msg("Needs review") mean on a repo?',
    a: msg(
      "One README wording check matched and nothing else did, on an established repo. The repo is not flagged and stays listed; the notice only asks you to look before downloading.",
    ),
    anchor: "malware-guard",
    pages: ["/repo"],
  },
  {
    q: msg("A README mentions ssh-keygen. Will that flag the repo?"),
    a: 'No. Standard key-generation commands such as ssh-keygen, openssl genrsa and gpg --gen-key are exempt from the "keygen" wording check.',
    anchor: "malware-guard",
    pages: ["/repo"],
  },
  {
    q: msg("Why is a repo missing from the screener or the rankings?"),
    a: 'It may be flagged by the malware guard. Untick msg("Hide flagged repos") in the screener to see flagged repos. Adult-content repos are hidden by default too; untick msg("Hide adult content") to see them. Private repositories are never listed at all.',
    anchor: "malware-guard",
    pages: ["/screener", "/"],
  },
  {
    q: msg("Why don't I see NSFW or adult repos?"),
    a: 'Lists hide them by default with a rule-based word and topic filter. Untick msg("Hide adult content") in the screener to see them. The filter can miss some adult repos and can hide a repo that only mentions a term.',
    anchor: "adult-content",
    pages: ["/screener"],
  },
  {
    q: msg("Why is a repo missing from the Call board or the home page?"),
    a: msg(
      "It may be not featured: repos whose name, description or topics read like a tool built to get around AI safety or software protection stay searchable, with their score unchanged, but are kept off the Call board, the home page and Calls, and are never made a Call. Its dossier says so.",
    ),
    anchor: "not-featured",
    pages: ["/calls", "/"],
  },
  {
    q: msg("Does no flag mean a repo is safe?"),
    a: msg(
      "No. The guard is a warning system with narrow checks. A repo with no flag is not proven safe, and a flag is not proof of malware.",
    ),
    anchor: "malware-guard",
    pages: ["/repo", "/screener"],
  },
  {
    q: msg("Is the Early Signal a prediction I can rely on?"),
    a: 'No. It is a 0–100 score built from six public signals, shown with its confidence. It is a signal, not advice, and it stays msg("warming up") until a repo has 7 days of readings.',
    anchor: "early-signal",
    pages: ["/", "/repo", "/calls"],
  },
  {
    q: msg("Why is nothing labelled Breakout?"),
    a: msg(
      "Breakout needs measured growth: the measured velocity windows alone must add up to 25 or more. Estimates count for nothing, so Breakout can be 0 while readings build up.",
    ),
    anchor: "labels",
    pages: ["/", "/screener"],
  },
  {
    q: "What does “Warming up” or ≈ mean next to a number?",
    a: msg(
      "Warming up means Omnivarus does not have enough of its own readings yet. ≈ marks an estimate from the lifetime star rate, not observed growth. Neither is ever shown as a velocity of 0. A repo with zero stars and no readings shows warming up for momentum and its signal badge until it gets a star or a real reading.",
    ),
    anchor: "warming",
    pages: ["/", "/repo", "/screener", "/calls"],
  },
  {
    q: msg("Is the Called it hit rate cherry-picked?"),
    a: msg(
      "No. Every call is logged with its date when it is made and is never edited or removed; misses stay next to hits. The rate only counts calls old enough to check, and the number of checked calls is shown with it. A small number of calls says little.",
    ),
    anchor: "called-it",
    pages: ["/calls"],
  },
  {
    q: msg("How do I know calls weren't edited afterwards?"),
    a: msg(
      "Once a day Omnivarus publishes a SHA-256 fingerprint of every call to the calls-ledger branch of its public GitHub repository. Press Check it now on the Called it page, or recompute the fingerprints yourself from the public calls download. It proves a call hasn't changed since its first daily fingerprint; it doesn't cover the hours before that, and it says nothing about whether the call was right.",
    ),
    anchor: "calls-proof",
    pages: ["/calls"],
  },
  {
    q: msg("Why are some numbers an hour or two older than usual?"),
    a: msg(
      "GitHub allows only so many requests an hour. If Omnivarus uses up a limit, the requests that hit it are skipped and tried again on a later hourly run, so a few readings can lag for an hour or two. We get a warning before that happens, and nothing is guessed to fill the gap.",
    ),
    anchor: "rate-limit",
    pages: ["/", "/screener"],
  },
  {
    q: msg("How do I get a copy of my data?"),
    a: msg(
      "Sign in, open Profile and press Download my data. The JSON file holds everything we store for your account: email, sign-in methods, watchlist, followed builders, votes, posts, suggestions and reports. It is made when you ask and we keep no copy. To delete your account, write to us from the Privacy page.",
    ),
    anchor: "your-data",
    pages: ["/profile", "/privacy"],
  },
  {
    q: msg("What does the maintenance banner mean?"),
    a: msg(
      "An admin has switched on a notice that the site is being worked on. Pages keep working while it shows, but some numbers may be out of date for a short while. It is switched off by hand when the work is done.",
    ),
    anchor: "maintenance",
    pages: ["/"],
  },
  {
    q: msg("Is a Q-Day readiness score a security audit?"),
    a: msg(
      "No. It is a first-pass reading: the scanner matches algorithm names in public code and dependency lists. It cannot tell how an algorithm is used, and tests, comments and documentation count as matches.",
    ),
    anchor: "qday",
    pages: ["/qday", "/scanner"],
  },
  {
    q: msg("What is the Supply chain grade on a dossier?"),
    a: msg(
      "It's the repo's OpenSSF Scorecard reading: an automated 0 to 10 grade for things like pinned dependencies, signed releases, safe CI workflows and branch protection, read live from Scorecard's free API. Omnivarus shows it as read and never folds it into its own scores. It is not a security audit.",
    ),
    anchor: "supply-chain",
    pages: ["/repo"],
  },
  {
    q: msg("What does the AI and agent security panel check?"),
    a: msg(
      "If a repo uses an agent framework or MCP SDK (or has topics like mcp-server), Omnivarus lists six safeguards: tool permissions, sandboxing, prompt-injection defence, audit trail, agent identity and human approval. Mentioned means the README names it. Implemented means a known library for it is a dependency. It does not read source code or test the agent, so nothing is Verified, and No evidence found is not a vulnerability: the safeguard may still exist where Omnivarus does not look. 0 of 6 counts evidence, not risk.",
    ),
    anchor: "agent-security",
    pages: ["/repo"],
  },
  {
    q: msg("What does the CI/CD and build integrity panel check?"),
    a: msg(
      "It reads a repo's public GitHub Actions workflow files and recent release file names for five things: token permissions, third-party actions pinned to a commit, fork pull requests run with secrets, untrusted text pasted into scripts, and signed releases or provenance, plus whether deploys use short-lived cloud identity (OIDC) or stored keys. Pattern to review is a known risky pattern, not a confirmed vulnerability. It can't see repo settings or cloud accounts.",
    ),
    anchor: "build-integrity",
    pages: ["/repo"],
  },
  {
    q: msg("Does the Secrets hygiene panel mean a repo leaked a secret?"),
    a: msg(
      "No. GitHub's secret-scanning alerts are private, so Omnivarus only sees file names, workflow files, .gitignore and pre-commit config. It counts files whose names often hold secrets, such as .env, but never opens them or shows their paths, and the file may hold placeholders. No evidence found means it didn't see a scanner or rule, not that secrets leaked.",
    ),
    anchor: "secrets-hygiene",
    pages: ["/repo"],
  },
  {
    q: msg("Does 0 of 6 or No evidence found mean a repo is vulnerable?"),
    a: msg(
      "No. On every evidence panel, No evidence found means Omnivarus didn't see that safeguard in the public sources it reads. It may be built by hand or documented somewhere Omnivarus doesn't look. Counts like 0 of 6 count evidence seen, not risk, and none of these panels changes a score.",
    ),
    anchor: "agent-security",
    pages: ["/repo"],
  },
  {
    q: msg("What does the Identity and passkeys panel check?"),
    a: msg(
      "Whether a repo shows evidence of passkeys, WebAuthn, hardware security keys or a phishing-resistant sign-in service. Mentioned means the README or topics name them. Implemented means a known library for it is a dependency. Omnivarus does not read source code or test sign-in, so Verified and Adopted stay empty, and No evidence found is not a fault: most repos have no sign-in of their own.",
    ),
    anchor: "identity-passkeys",
    pages: ["/repo"],
  },
  {
    q: msg("What do Watched by and the signal chips on the Screener mean?"),
    a: msg(
      "Watched by counts signed-in members with the repo on their watchlist; device-only watchlists are never counted. The chips are 7-day totals of visitor opinions (Boost, Used in prod, Side project, Great docs, Setup friction), and Vote lets signed-in visitors add theirs. On wider screens they have their own Community column. Nobody can see who watched or voted, and neither number feeds momentum, Early Signal, Called it or any label. Most watched, Most boosted, Most used in prod and Best docs are only sort orders.",
    ),
    anchor: "community",
    pages: ["/screener"],
  },
  {
    q: msg("Why does a repo say it's not in OpenSSF Scorecard?"),
    a: msg(
      "Scorecard scans about a million widely used projects each week, so many new or small repos have no reading yet. No reading is not a bad grade. Owners can add the Scorecard GitHub Action to get one.",
    ),
    anchor: "supply-chain",
    pages: ["/repo"],
  },
  {
    q: 'Is P-256 broken? What does msg("256-bit curve: under watch") mean?',
    a: msg(
      "Nothing public shows P-256 or other 256-bit curves broken. Since December 2026 the NSA, Chrome and Germany's BSI have advised moving off them as a precaution, and Chrome stops trusting P-256 CA keys on 15 March 2027. The label marks repos using these curves and never changes the score.",
    ),
    anchor: "december-2026",
    pages: ["/qday", "/scanner"],
  },
  {
    q: msg("A library says it supports ML-KEM. Why is it only Mentioned?"),
    a: msg(
      "Mentioned means the names appear in its files, which includes docs and comments. Implemented needs a dependency on a known post-quantum library, or the repo being one of those known libraries itself. Omnivarus does not read source code, so any other library that writes its own ML-KEM stays at Mentioned, and nothing is Verified until there is an independent test source.",
    ),
    anchor: "evidence-levels",
    pages: ["/qday", "/scanner"],
  },
  {
    q: msg("Does the post-quantum scanner show where the problems are?"),
    a: msg(
      "No. Public pages show a grade and counts only, never file paths, package names or advisory text. Full findings are planned for verified repo owners.",
    ),
    anchor: "post-quantum",
    pages: ["/scanner", "/qday"],
  },
  {
    q: msg("Why does a builder have two follower numbers?"),
    a: 'msg("Follows on Omnivarus") counts signed-in Omnivarus members who follow the builder here. msg("GitHub followers") is read from GitHub. Most followed uses only the first; follows saved on a device while signed out are not counted.',
    anchor: "builders",
    pages: ["/authors", "/followers", "/author", "/graph"],
  },
  {
    q: msg("Can Omnivarus tell me when a repo on my watchlist changes?"),
    a: msg(
      "Yes, inside the site. When a watched repo's signal label changes, for example it reaches Breakout or gets flagged, the Watchlist link shows a small number and the repo is marked Alert on your Watchlist. Press Mark all seen to clear it. It is worked out in your browser, so there are no emails or push notifications yet, and each device keeps its own starting point.",
    ),
    anchor: "watchlist-changes",
    pages: ["/watchlist"],
  },
  {
    q: msg("How do I move my watchlist to another device?"),
    a: msg(
      "Open Watchlist, press Export, then Import that file on the other device. Or sign in on both: a signed-in watchlist follows your account. Import only adds and never removes anything.",
    ),
    anchor: "watchlist-export",
    pages: ["/watchlist"],
  },
  {
    q: msg("Why does my watchlist show different changes on another device?"),
    a: 'msg("Since your last visit") is worked out in each browser from the numbers that browser last saw, so each device has its own starting point. Press Mark all seen to reset it on that device.',
    anchor: "watchlist-changes",
    pages: ["/watchlist"],
  },
  {
    q: msg("Is my compare tray or recently viewed list saved to my account?"),
    a: msg(
      "No. Both stay in this browser only and are never sent to Omnivarus. Use Clear to empty them.",
    ),
    anchor: "compare-tray",
    pages: ["/compare"],
  },
  {
    q: msg("Can Omnivarus show my private repository?"),
    a: msg(
      "No. Only repositories GitHub marks public are stored or shown, and a tracked repo that turns private is removed at the next hourly check.",
    ),
    anchor: "data-source",
    pages: ["/repo", "/screener"],
  },
  {
    q: 'Why did my suggestion say msg("Already planned")?',
    a: msg(
      "Its words matched an item on the main or future roadmap. Upvote that item instead; if the match is wrong, reword the title to say what is different.",
    ),
    anchor: "roadmap",
    pages: ["/roadmap"],
  },
  {
    q: msg("Why can't I see my suggestion on the Roadmap page?"),
    a: 'New accounts (under 7 days) and accounts with a rejected post go to the admin queue first. You can see it under msg("Your suggestions") while it waits.',
    anchor: "roadmap",
    pages: ["/roadmap"],
  },
  {
    q: msg("Why was my suggestion blocked?"),
    a: msg(
      "The reason is shown when it happens: more than 2 links, links only, too short, a repeat, a fourth suggestion in a day, or a house-rule conflict. A suggestion sharing 60% or more of its words with an existing request becomes an upvote instead.",
    ),
    anchor: "roadmap",
    pages: ["/roadmap"],
  },
  {
    q: msg("Do the label counts on the home page cover every repo?"),
    a: msg(
      "Yes. Breakout, Climbing, Steady and Cooling are counted across every tracked repo that is not flagged, with the same rules as the badges, and refresh every minute.",
    ),
    anchor: "labels",
    pages: ["/"],
  },
  {
    q: msg("Is the ? helper an AI chatbot?"),
    a: msg(
      "No. It matches the words you type against these quick answers and the glossary, with fixed rules. Nothing you type leaves your browser, and it can only answer what is written here; for anything else, read the Method page or suggest a question on the Roadmap.",
    ),
    anchor: "faq",
    pages: [],
  },
  {
    q: msg("Why does a repo with RSA and no post-quantum crypto score 50, not higher?"),
    a: msg(
      "A scan that finds no ML-KEM or ML-DSA in the code and no post-quantum library in the dependencies is capped at 50, which reads Not ready. Before 19 Dec 2026 a repo with only one classical family could score 80 and read PQC-ready; that was wrong and older reports were corrected.",
    ),
    anchor: "post-quantum",
    pages: ["/scanner", "/qday"],
  },
  {
    q: msg("Why is a repo that uses ML-KEM only In transition, not PQC-ready?"),
    a: msg(
      "PQC-ready needs broad post-quantum use. If ML-KEM or ML-DSA is named in fewer than 3 files and no post-quantum library is a dependency, or more files still name RSA or elliptic curves than post-quantum algorithms, the score stops at 79, which reads In transition. Before 19 Dec 2026 a single file naming ML-KEM could make a repo read ready.",
    ),
    anchor: "post-quantum",
    pages: ["/scanner", "/qday"],
  },
  {
    q: msg("How old can a scanner report be?"),
    a: msg(
      "A report stays on file until the repo is scanned again, so it can be days old; its date and age are shown on it. A signed-in visitor can rescan once it is 24 hours old. Only the libraries on the Q-Day leaderboard are rescanned automatically.",
    ),
    anchor: "post-quantum",
    pages: ["/scanner"],
  },
  {
    q: msg("What happens when a repo is moved or renamed on GitHub?"),
    a: msg(
      "Omnivarus follows it. The hourly reading picks up the new name, the old address forwards to the dossier under the new name, and a watchlist entry saved under the old name is updated. A rename is only noticed once GitHub reports it, so it can take up to an hour.",
    ),
    anchor: "moved-repos",
    pages: ["/repo", "/watchlist"],
  },
  {
    q: 'What does "Custom" license mean?',
    a: msg(
      "The repo has a license file, but GitHub cannot match it to a standard license. It may be the project's own terms, several licenses in one file, or a standard license with extra text. The dossier reads the file and names a standard license when it finds its wording (for example CC-BY-4.0), but it cannot see added terms, so read the file. Unspecified is different: no license file was found.",
    ),
    anchor: "licenses",
    pages: ["/repo", "/compare"],
  },
];

export type HelpResult = {
  kind: "answer" | "term";
  title: string;
  body: string;
  anchor: string;
};

const STOP = new Set(
  msg(
    "a an and are as at be but by can do does did for from how i if in is it its me my of on or so that the this to was what when where which who why will with you your there their they them about any get got not no",
  ).split(" "),
);

// Words newcomers use, mapped to the words the answers use. Keep both sides lowercase.
const SYNONYMS: Record<string, string[]> = {
  virus: ["malware"],
  malicious: ["malware"],
  scam: ["malware"],
  safe: ["malware", "flag"],
  safety: ["malware", "flag"],
  dangerous: ["malware", "flag"],
  nsfw: ["adult"],
  porn: ["adult"],
  explicit: ["adult"],
  hidden: ["missing", "hide"],
  gone: ["missing"],
  disappeared: ["missing"],
  predict: ["early", "signal", "prediction"],
  prediction: ["early", "signal"],
  score: ["signal", "momentum"],
  trending: ["momentum", "breakout"],
  quantum: ["q-day", "post-quantum"],
  qday: ["q-day"],
  pqc: ["post-quantum", "q-day"],
  p256: ["256-bit", "curve"],
  ecdsa: ["256-bit", "curve"],
  evidence: ["mentioned", "implemented"],
  crypto: ["post-quantum"],
  backup: ["export", "watchlist"],
  save: ["watchlist", "export"],
  bookmark: ["watchlist"],
  phone: ["device"],
  laptop: ["device"],
  accuracy: ["hit", "rate", "called"],
  track: ["called", "record"],
  zero: ["warming"],
  approx: ["estimate"],
  estimated: ["estimate"],
  idea: ["suggestion", "roadmap"],
  request: ["suggestion", "roadmap"],
  follower: ["followers", "follows"],
  private: ["private"],
  renamed: ["moved"],
  rename: ["moved"],
  transferred: ["moved"],
  licence: ["license"],
  noassertion: ["custom", "license"],
  ai: ["ai", "chatbot"],
  bot: ["chatbot", "ai"],
};

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/≈/g, " estimate ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ""))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

const stem = (t: string) => (t.length > 4 ? t.replace(/(ing|ed|es|s)$/, "") : t);

function scoreText(query: string[], title: string, body: string): number {
  const tt = tokens(title).map(stem);
  const bt = tokens(body).map(stem);
  let score = 0;
  for (const raw of query) {
    const q = stem(raw);
    const hit = (list: string[]) => list.some((w) => w === q || (q.length >= 4 && w.startsWith(q)));
    if (hit(tt)) score += 3;
    else if (hit(bt)) score += 1;
  }
  return score;
}

function expand(query: string): string[] {
  const base = tokens(query);
  const out = new Set(base);
  for (const t of base) for (const s of SYNONYMS[t] ?? []) out.add(s);
  return [...out];
}

const TERMS: HelpResult[] = Object.values(GLOSSARY).map((g) => ({
  kind: "term",
  title: g.title,
  body: g.body,
  anchor: g.anchor,
}));

const ANSWERS: HelpResult[] = FAQ.map((e) => ({
  kind: "answer",
  title: e.q,
  body: e.a,
  anchor: e.anchor,
}));

const ALL: HelpResult[] = [...ANSWERS, ...TERMS];

/**
 * Words found in more than a quarter of all entries ("repo", "score") say little about what was
 * asked, so they are dropped from the question whenever a rarer word is left. This keeps
 * "why is my repo not breakout" on the Breakout rule instead of on any answer about repos.
 */
function specific(query: string[]): string[] {
  const rare = query.filter(
    (t) => ALL.filter((r) => scoreText([t], r.title, r.body) > 0).length <= ALL.length / 4,
  );
  return rare.length > 0 ? rare : query;
}

/** Best matches first; empty when nothing shares a word with the question. */
export function searchHelp(query: string, limit = 6): HelpResult[] {
  const q = specific(expand(query));
  if (q.length === 0) return [];
  return ALL.map((r, i) => ({ r, i, s: scoreText(q, r.title, r.body) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.r);
}

export function matchesPage(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Answers suggested for the page you are on, or a starter set elsewhere. */
export function pageSuggestions(pathname: string, limit = 4): HelpResult[] {
  const here = ANSWERS.filter((_, i) => FAQ[i]?.pages.some((p) => matchesPage(pathname, p)));
  const starters = [6, 8, 5, 9].flatMap((i) => ANSWERS[i] ?? []);
  return (here.length ? here : starters).slice(0, limit);
}

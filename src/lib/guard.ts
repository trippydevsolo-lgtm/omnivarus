// Malware guard: content-based checks only. Nothing here reads a country, language or owner name.
// A flag is a warning to look closer, not proof; a clean result is not a guarantee.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

/** `level: "review"` marks a weaker signal: the repo stays listed and its dossier says "Needs review". */
export type GuardFlag = { id: string; label: string; detail: string; level?: "review" };

/** True when at least one check is a full flag, so the repo is hidden from rankings. Review-level checks alone never hide a repo. */
export const isHidden = (flags: GuardFlag[]) => flags.some((f) => f.level !== "review");

/** Star gain in a day that counts as a spike for the activity check. */
export const SPIKE_GAIN_24H = 50;
/**
 * Average stars a day since a brand-new repo was made that count like a one-day spike for the lure check.
 * Lure networks buy their stars in one burst, so a repo read a few days later shows a small day gain but a
 * star total its age can't explain. Regression: 90 of one network's repos (446-472 stars at 6 days old,
 * +32 a day at most when read) stayed listed in Dec 2026 while 93 siblings read on the burst day were hidden.
 */
export const LURE_AVG_GAIN = 50;
/** Whole stars a day since the repo was made (a repo under a day old counts as one day). Null when unknown. */
export function starPace(
  stars: number | null | undefined,
  repoAgeDays: number | null | undefined,
): number | null {
  if (stars == null || repoAgeDays == null) return null;
  return Math.floor(stars / Math.max(1, repoAgeDays));
}
/** An owner account younger than this is "brand new". */
export const NEW_ACCOUNT_DAYS = 30;
/** At most this many commits in 90 days counts as "no real commits". */
export const THIN_COMMITS = 3;
/** Root-file checks only fire on near-empty repos: at most this many top-level entries. */
export const BARE_ROOT = 8;
/** The lure check allows a little more padding than THIN_COMMITS: lure repos ship a handful of filler commits. */
export const LURE_MAX_COMMITS = 15;
/** "Established": the owner account, and the repo when it has few recent commits, are at least this old. */
export const ESTABLISHED_DAYS = 365;

// Standard key-generation commands. They are removed from the text before the wording checks run,
// so `ssh-keygen` in a README is never read as a cracked-software "keygen".
const KEY_TOOLS =
  /\b(?:(?:ssh|age|wg|step|minisign|cosign|jwt|jwk|rsa|ecdsa|ed25519|dkim|tls|ssl|gpg|pgp|sops|nkeys|paseto|dnssec|tsig|rndc)-keygen|wg\s+genkey|puttygen|keytool\s+-genkey(?:pair)?|openssl\s+(?:genrsa|genpkey|gendsa|ecparam|req|rand)|gpg2?\s+--(?:full-|quick-)?gen(?:erate)?-key)\b/gi;

// Words that show the text is about defending against malware, not handing it out.
const DEFENSIVE =
  /\b(detect(ion|or|s)?|analy[sz](is|er|e)|defen[cs]e|research|removal|remover|protect(ion)?|awesome|yara|honeypot|sandbox|anti-?(cheat|malware|virus)|forensic|threat intel|cheat ?sheet)/i;

// Games whose cheat, trainer and mod-menu repos are a common malware lure. Rust, Minecraft's "scripts" and similar
// words that also name ordinary code are left out on purpose.
const GAMES =
  "roblox|fortnite|valorant|cs2|csgo|gta ?v?|minecraft|warzone|apex|pubg|palworld|enshrouded|tarkov|dayz|overwatch|marvel rivals|deadlock|delta force|arc raiders|battlefield|warframe|8 ?ball pool|8bp|blox fruits|da hood|limbus company|rainbow six|r6 siege|rivals";

const TEXT_CHECKS: { id: string; label: string; re: RegExp }[] = [
  {
    id: "text-crack",
    label: msg("Offers cracked or pirated software"),
    re: /\b(cracked|keygen|key generator|activator|nulled|warez|pre-?activated|license bypass|serial key|crack (download|free|latest|full|20\d\d)|patched(?![ -]?fonts?)\b.{0,120}\b(download|free|full version|unlocked)|(download|free)\b.{0,120}\bpatched(?![ -]?fonts?))\b/i,
  },
  {
    id: "text-cheat",
    label: msg("Offers game cheats or hacks"),
    re: new RegExp(
      String.raw`\b(aimbot|wall ?hack|esp (hack|cheat|overlay)|triggerbot|no ?recoil|mod ?menu|hwid spoofer|(undetected|external|internal) (cheats?|hacks?)|(${GAMES})\b.{0,40}\b(executor|cheats?|hacks?|injector|trainer|mod ?menu|esp|aimbot)|(cheats?|hacks?|trainer)\b.{0,20}\b(${GAMES}))\b`,
      "i",
    ),
  },
  {
    id: "text-fakeport",
    label: msg("Offers a PC version of a game that has none"),
    re: /\b(gta ?(6|vi)|gta6|gtavi)\b.{0,60}\b(pc|windows|launcher|port|download|installer|crack|fps boost)\b|\b(pc|windows|launcher|port|download|installer)\b.{0,30}\b(gta ?(6|vi)|gta6)\b/i,
  },
  {
    id: "text-premium",
    label: msg("Promises paid features for free"),
    re: /\b(free (premium|nitro|robux|v-?bucks)|premium (unlocked|for free)|unlock(ed)? premium|free (spotify|netflix|adobe|office) (premium|account|license))\b/i,
  },
  {
    id: "text-stealer",
    label: msg("Mentions stealer or remote-access malware"),
    re: /\b(stealer|token grabber|password grabber|crypter|fud (crypter|payload|rat)|rat builder|remote access trojan|hvnc|clipper malware|ransomware builder)\b/i,
  },
  {
    id: "text-archive",
    label: msg("Points to a password-protected download"),
    re: /(password[- ]protected (archive|zip|rar|7z)|\b(archive|zip|rar|7z) password\b|\bpass(word)?\s*[:=]\s*\S{3,}[^\n]{0,60}\.(zip|rar|7z)|\.(zip|rar|7z)\b[^\n]{0,60}\bpass(word)?\s*[:=]\s*\S{3,})/i,
  },
];

/** Ids of the text patterns found in a description, topic list or README. */
export function textHits(text: string | null | undefined): string[] {
  if (!text) return [];
  const cleaned = text.replace(KEY_TOOLS, " ");
  const defensive = DEFENSIVE.test(cleaned);
  return TEXT_CHECKS.filter(
    (c) => c.re.test(cleaned) && !(defensive && c.id !== "text-archive"),
  ).map((c) => c.id);
}

/** True when the homepage is the owner's own GitHub Pages site (owner.github.io). */
export function ownPagesHomepage(
  homepage: string | null | undefined,
  fullName: string | null | undefined,
): boolean {
  if (!homepage || !fullName) return false;
  const owner = fullName.split("/")[0]?.toLowerCase();
  if (!owner) return false;
  try {
    return new URL(homepage).hostname.toLowerCase() === `${owner}.github.io`;
  } catch {
    return false;
  }
}

/**
 * Fresh-account lure: a brand-new account and a brand-new repo, a star spike (in the last day, or on average since the
 * repo was made), only a few filler commits, and a homepage on the owner's own GitHub Pages site. This is the shape of
 * fake "free download" repos for paid desktop software, which avoid the wording checks and keep their files in
 * subfolders. Returns null when something it needs was not read.
 */
export function lureFlag(input: GuardInput): GuardFlag | null {
  if (input.ownerAgeDays == null || input.repoAgeDays == null || input.commits90d == null)
    return null;
  const pace = starPace(input.stars, input.repoAgeDays);
  if (input.gain24h == null && pace == null) return null;
  const dayJump = input.gain24h != null && input.gain24h >= SPIKE_GAIN_24H;
  const fastPace = pace != null && pace >= LURE_AVG_GAIN;
  const hit =
    (dayJump || fastPace) &&
    input.ownerAgeDays < NEW_ACCOUNT_DAYS &&
    input.repoAgeDays < NEW_ACCOUNT_DAYS &&
    input.commits90d <= LURE_MAX_COMMITS &&
    ownPagesHomepage(input.homepage, input.fullName);
  if (!hit) return null;
  const label = msg("Brand-new account sending visitors to its own download page");
  if (dayJump)
    return {
      id: "activity-lure",
      label,
      detail: interpolate(
        msg(
          "Activity check: an owner account and repo under {newAccountDays} days old, +{gain24h} stars in a day, {commits90d} commits, and a homepage on the owner's own GitHub Pages site. Fake free-download repos for paid software look like this.",
        ),
        {
          gain24h: input.gain24h ?? 0,
          newAccountDays: NEW_ACCOUNT_DAYS,
          commits90d: input.commits90d,
        },
      ),
    };
  return {
    id: "activity-lure",
    label,
    detail: interpolate(
      msg(
        "Activity check: an owner account and repo under {newAccountDays} days old, {stars} stars in {repoAgeDays} days (about {pace} a day), {commits90d} commits, and a homepage on the owner's own GitHub Pages site. Fake free-download repos for paid software look like this.",
      ),
      {
        newAccountDays: NEW_ACCOUNT_DAYS,
        stars: input.stars ?? 0,
        repoAgeDays: Math.max(1, input.repoAgeDays),
        pace: pace ?? 0,
        commits90d: input.commits90d,
      },
    ),
  };
}

// Redirect-page lure: a near-empty static page that sends visitors to another site.
const REDIRECT =
  /(?:window\.|document\.|top\.|self\.)?location(?:\.href)?\s*=(?!=)|location\.(?:replace|assign)\s*\(|http-equiv\s*=\s*["']?refresh/i;
const OS_SNIFF =
  /navigator\.(?:userAgent|platform|userAgentData|vendor)[\s\S]{0,400}\b(?:win|windows|mac|macos|darwin)\b/i;
const DOWNLOAD_WORDS = /\b(?:download|installer|setup\.exe|preparing your)\b/i;
const SAFE_HOSTS = /(^|\.)(github\.com|github\.io|githubusercontent\.com|w3\.org)$/i;

/** Absolute web addresses in a page or script whose host is not GitHub's own. */
export function offSiteHosts(text: string): string[] {
  const hosts = new Set<string>();
  for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
    const host = (m[1] ?? "").toLowerCase();
    if (host && !SAFE_HOSTS.test(host)) hosts.add(host);
  }
  return [...hosts];
}

/**
 * True when the top-level page and scripts of a near-empty repo send the visitor to another site and either read
 * the visitor's operating system or talk about a download. That is the shape of fake "preparing your download"
 * pages that hand off to a malware site. A plain redirect with no download wording or OS check does not count.
 */
export function redirectPage(text: string | null | undefined): boolean {
  if (!text) return false;
  return (
    REDIRECT.test(text) &&
    offSiteHosts(text).length > 0 &&
    (OS_SNIFF.test(text) || DOWNLOAD_WORDS.test(text))
  );
}

// README download-button lure: a README whose buttons or links fetch a program, script or archive straight from a
// file address, in a repo that holds nothing but documents. Shape of kathaleenprahm/Disk-sentinel-cli (hidden
// 29 Dec 2026): README and LICENSE only, "Download PS1" and "Download MSI" badges and a "git clone" of a .rar, with
// no homepage, so the fresh-account lure check (which needs the owner's own GitHub Pages site) never fired.
const PROGRAM_LINK =
  /https?:\/\/[^\s)"'<>]+?\.(?:exe|msi|scr|pif|ps1|bat|cmd|vbs|zip|rar|7z)(?=[\s)"'<>?#]|$)/i;
/** Top-level files that are only documents, images or Git settings. */
const DOC_FILE =
  /^(?:(?:readme|license|licence|copying|notice|changelog|changes|security|contributing|code_of_conduct|authors)(?:\.[a-z]+)?|\.git\w*|\.editorconfig|[^/]+\.(?:md|markdown|txt|rst|png|jpe?g|gif|svg|webp))$/i;
/** Top-level folders that hold only pictures or docs in such repos. */
const DOC_DIR = /^(?:assets|images?|img|imgs|media|screenshots?|docs|\.github)$/i;

/** True when the README links straight to a downloadable program, script or archive file. */
export function readmeProgramLink(text: string | null | undefined): boolean {
  return !!text && PROGRAM_LINK.test(text);
}

/** True when a repo's top level holds documents only: no source code, build file or program folder. */
export function docsOnlyRoot(
  root: { path: string; type: "file" | "dir" }[] | null | undefined,
): boolean {
  if (!root || root.length === 0 || root.length > BARE_ROOT) return false;
  return root.every((e) => (e.type === "dir" ? DOC_DIR.test(e.path) : DOC_FILE.test(e.path)));
}

/**
 * README download lure: a documents-only repo whose README links straight to a program, script or archive file.
 * The code it describes is not in the repo, so the only thing a visitor can get from it is that download.
 */
export function readmeDownload(
  readme: string | null | undefined,
  root: { path: string; type: "file" | "dir" }[] | null | undefined,
): boolean {
  return docsOnlyRoot(root) && readmeProgramLink(readme);
}

/** True for flags the hourly text pass owns (the rest come from the dossier's deeper checks). */
export const isListFlag = (id: string) => id.startsWith("text-");

/**
 * Hourly pass: refresh wording flags, add a star-spike or fresh-account lure from stored details, and set or clear
 * the same-day star batch flag (`batch`: a flag sets it, null clears it, undefined leaves it as stored).
 * A stored activity-spike is never cleared here: the spike needs 50+ stars in a day, so dropping it
 * the next day would put a fake-star repo back on the lists.
 */
export function mergeHourlyFlags(
  stored: GuardFlag[],
  text: { description: string | null; topics: string[] },
  spike: GuardFlag | null | undefined,
  lure: GuardFlag | null | undefined,
  batch?: GuardFlag | null,
): GuardFlag[] {
  const kept = stored.filter(
    (f) =>
      !isListFlag(f.id) &&
      !(f.id === "activity-lure" && lure !== undefined) &&
      !(f.id === BATCH_ID && batch !== undefined),
  );
  return [
    ...guardFlags(text),
    ...kept,
    ...(spike && !kept.some((f) => f.id === "activity-spike") ? [spike] : []),
    ...(lure && !kept.some((f) => f.id === "activity-lure" || f.id === "activity-spike")
      ? [lure]
      : []),
    ...(batch ? [batch] : []),
  ];
}

export const BATCH_ID = "activity-batch";
/** A batch needs repos from at least this many different owners, this one included. */
export const BATCH_MIN_OWNERS = 5;
/** Only repos younger than this are compared. */
export const BATCH_MAX_AGE_DAYS = 30;
/** Stars within 1% (or 3 stars) of each other count as the same count. */
export const batchTwins = (a: number, b: number) =>
  Math.min(a, b) >= 50 && Math.abs(a - b) <= Math.max(3, Math.max(a, b) * 0.01);

export type BatchRepo = {
  id: number;
  full_name: string;
  stars: number | null;
  repo_created_at: string | null;
  flag_reasons: unknown;
  /** Stored dossier details; only `commits.sampled` is read. */
  details?: unknown;
};

const sampledCommits = (details: unknown): number | null => {
  const n = (details as { commits?: { sampled?: unknown } } | null)?.commits?.sampled;
  return typeof n === "number" ? n : null;
};

/**
 * Same-day star batch: repos made on the same UTC day by different owners that all sit at nearly the same star count.
 * Lure networks star their whole batch at once (ten cheat repos made on 24 Dec 2026 sat at 284 to 286 stars), while
 * real repos made the same day rarely land within 1% of each other five times over. A repo with a real history (more
 * than LURE_MAX_COMMITS commits read) is never flagged this way: real projects can fall inside a big network's star
 * band. A repo with a handful of commits is flagged only when another repo in its batch is already hidden by a
 * different check; a repo whose commits were not read yet is left alone until they are.
 * Returns the flag for every repo in a batch, and null for every other young repo, so a batch that drifts apart clears.
 */
export function batchFlags<T extends BatchRepo>(
  repos: T[],
  now: number,
): Map<number, GuardFlag | null> {
  const out = new Map<number, GuardFlag | null>();
  const byDay = new Map<string, T[]>();
  for (const r of repos) {
    const made = r.repo_created_at ? Date.parse(r.repo_created_at) : Number.NaN;
    if (!Number.isFinite(made) || now - made >= BATCH_MAX_AGE_DAYS * 86_400_000) continue;
    out.set(r.id, null);
    if ((r.stars ?? 0) < 50) continue;
    const day = new Date(made).toISOString().slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), r]);
  }
  const owner = (r: T) => (r.full_name.split("/")[0] ?? "").toLowerCase();
  const hiddenElsewhere = (r: T) =>
    isHidden(
      (Array.isArray(r.flag_reasons) ? (r.flag_reasons as GuardFlag[]) : []).filter(
        (f) => f.id !== BATCH_ID,
      ),
    );
  for (const group of byDay.values()) {
    for (const r of group) {
      const twins = group.filter(
        (o) => o.id !== r.id && owner(o) !== owner(r) && batchTwins(o.stars ?? 0, r.stars ?? 0),
      );
      const owners = new Set([owner(r), ...twins.map(owner)]);
      if (owners.size < BATCH_MIN_OWNERS) continue;
      const commits = sampledCommits(r.details);
      if (commits == null || commits > LURE_MAX_COMMITS || !twins.some(hiddenElsewhere)) continue;
      out.set(r.id, {
        id: BATCH_ID,
        label: msg("Part of a same-day star batch"),
        detail: interpolate(
          msg(
            "Activity check: made the same day as repos from {owners} other owners that all sit at nearly the same star count ({stars}), with only a few commits, and one of them is already flagged. Lure networks star a whole batch at once.",
          ),
          { owners: owners.size - 1, stars: r.stars ?? 0 },
        ),
      });
    }
  }
  return out;
}

const BINARY = /\.(exe|scr|msi|pif|com)$/i;
const SCRIPT = /\.(bat|cmd|ps1|vbs)$/i;
const ARCHIVE = /\.(zip|rar|7z)$/i;
const PACKED_JS = /(\.min\.js|obfuscat\w*\.js|payload\.\w+|loader\.js|stub\.\w+)$/i;

export type GuardInput = {
  description: string | null;
  topics: string[];
  /** Pattern ids already found in the full README (see textHits). */
  readmeHits?: string[] | undefined;
  root?: { path: string; type: "file" | "dir" }[] | undefined;
  /** Stars gained in the last measured day; null when not measured. */
  gain24h?: number | null | undefined;
  /** Current star count; with repoAgeDays it gives the average pace since the repo was made. */
  stars?: number | null | undefined;
  ownerAgeDays?: number | null | undefined;
  /** Commits in the last 90 days; null when not read. */
  commits90d?: number | null | undefined;
  /** Days since the repo was created; null when unknown. */
  repoAgeDays?: number | null | undefined;
  /** The repo's homepage link, as GitHub lists it. */
  homepage?: string | null | undefined;
  /** "owner/name", used to tell whether the homepage is the owner's own GitHub Pages site. */
  fullName?: string | null | undefined;
  /** Dependencies listed as malicious packages (OSV "MAL-" entries). */
  maliciousDeps?: number | null | undefined;
  /** True when the dossier's file check found an off-site download redirect page (see redirectPage). */
  redirectPage?: boolean | undefined;
  /** True when a documents-only repo's README links straight to a program, script or archive (see readmeDownload). */
  readmeDownload?: boolean | undefined;
};

/**
 * Established repo: an owner account at least ESTABLISHED_DAYS old, a real commit history (more than THIN_COMMITS
 * commits in 90 days, or a repo at least ESTABLISHED_DAYS old) and no program file or archive at the top level.
 */
export function isEstablished(input: GuardInput): boolean {
  const root = input.root ?? [];
  if (root.length === 0) return false;
  if (root.some((e) => e.type === "file" && (BINARY.test(e.path) || ARCHIVE.test(e.path))))
    return false;
  const history =
    (input.commits90d ?? 0) > THIN_COMMITS || (input.repoAgeDays ?? 0) >= ESTABLISHED_DAYS;
  return (input.ownerAgeDays ?? 0) >= ESTABLISHED_DAYS && history;
}

export function guardFlags(input: GuardInput): GuardFlag[] {
  const flags = rawFlags(input);
  // README wording alone on an established repo is a reason to look, not a reason to hide it.
  if (flags.length > 0 && flags.every((f) => f.id.startsWith("readme-")) && isEstablished(input)) {
    return flags.map((f) => ({
      ...f,
      level: "review" as const,
      detail: msg(
        "Wording check: the README matched this pattern. It is the only signal on an established repo, so the repo stays listed and is marked for review.",
      ),
    }));
  }
  return flags;
}

function rawFlags(input: GuardInput): GuardFlag[] {
  const flags: GuardFlag[] = [];
  const listed = textHits(`${input.description ?? ""} ${input.topics.join(" ")}`);
  const readme = input.readmeHits ?? [];
  for (const c of TEXT_CHECKS) {
    const inList = listed.includes(c.id);
    if (inList || readme.includes(c.id)) {
      flags.push({
        id: inList ? c.id : c.id.replace("text-", "readme-"),
        label: c.label,
        detail: interpolate(msg("Wording check: the {topics} matched this pattern."), {
          topics: inList ? "description or topics" : "README",
        }),
      });
    }
  }

  const root = input.root ?? [];
  const files = root.filter((e) => e.type === "file").map((e) => e.path);
  if (root.length > 0 && root.length <= BARE_ROOT) {
    if (files.some((f) => BINARY.test(f)))
      flags.push({
        id: "root-binary",
        label: msg("Ships a program file with almost no source"),
        detail: msg(
          "File check: a near-empty repo with an executable or installer at the top level. Omnivarus cannot verify who built or signed it.",
        ),
      });
    else if (files.some((f) => SCRIPT.test(f)) && root.every((e) => e.type === "file"))
      flags.push({
        id: "root-script",
        label: msg("Only a launcher script and no source"),
        detail: msg(
          "File check: a near-empty repo whose top level holds a .bat, .cmd, .ps1 or .vbs script and no source folders.",
        ),
      });
    if (files.some((f) => ARCHIVE.test(f)))
      flags.push({
        id: "root-archive",
        label: msg("Ships an archive with almost no source"),
        detail: msg(
          "File check: a near-empty repo with a zip, rar or 7z download at the top level.",
        ),
      });
    if (files.some((f) => PACKED_JS.test(f)))
      flags.push({
        id: "root-packed",
        label: msg("Ships a packed or obfuscated script"),
        detail: msg(
          "File check: a near-empty repo with a pre-minified or obfuscated-looking script at the top level.",
        ),
      });
    if (input.redirectPage) {
      const fresh =
        (input.ownerAgeDays != null && input.ownerAgeDays < NEW_ACCOUNT_DAYS) ||
        (input.repoAgeDays != null && input.repoAgeDays < NEW_ACCOUNT_DAYS);
      flags.push({
        id: "root-redirect",
        label: msg("A download page that sends visitors to another site"),
        detail: fresh
          ? msg(
              "File check: a near-empty repo whose top-level page sends visitors to a site outside GitHub and reads their operating system or talks about a download, on an account or repo under 30 days old. Fake download pages that hand off to malware sites look like this.",
            )
          : msg(
              "File check: a near-empty repo whose top-level page sends visitors to a site outside GitHub and reads their operating system or talks about a download. The account and repo are older than 30 days, so the repo stays listed and is marked for review.",
            ),
        ...(fresh ? {} : { level: "review" as const }),
      });
    }
  }

  if (input.readmeDownload && docsOnlyRoot(root)) {
    // Only a brand-new owner account hides the repo. Real closed-source apps ship this way too, from older
    // accounts with checksums and thousands of downloads (saieno/FF6-HD2D, ConnorAILaurent/PawMuse, 29 Dec):
    // those stay listed and are marked for review, because Omnivarus can't see the code behind the download.
    const fresh = input.ownerAgeDays != null && input.ownerAgeDays < NEW_ACCOUNT_DAYS;
    flags.push({
      id: "root-download",
      label: msg("README download buttons with no code in the repo"),
      detail: fresh
        ? msg(
            "File check: the repo holds only documents, and its README links straight to a program, script or archive file to download, on an owner account under 30 days old. Fake tool repos that hand out malware look like this.",
          )
        : msg(
            "File check: the repo holds only documents, and its README links straight to a program, script or archive file to download. The owner account is older than 30 days, so the repo stays listed and is marked for review: Omnivarus can't see the code behind the download.",
          ),
      ...(fresh ? {} : { level: "review" as const }),
    });
  }

  if (
    (input.gain24h ?? 0) >= SPIKE_GAIN_24H &&
    input.ownerAgeDays != null &&
    input.ownerAgeDays < NEW_ACCOUNT_DAYS &&
    input.commits90d != null &&
    input.commits90d <= THIN_COMMITS
  ) {
    flags.push({
      id: "activity-spike",
      label: msg("Star spike on a brand-new account with no real commits"),
      detail: interpolate(
        msg(
          "Activity check: +{gain24h} stars in a day, an owner account under {newAccountDays} days old and {commits90d} commits.",
        ),
        { gain24h: input.gain24h, newAccountDays: NEW_ACCOUNT_DAYS, commits90d: input.commits90d },
      ),
    });
  }

  const lure = lureFlag(input);
  if (lure && !flags.some((f) => f.id === "activity-spike")) flags.push(lure);

  if ((input.maliciousDeps ?? 0) > 0) {
    flags.push({
      id: "osv-malicious",
      label: msg("Depends on a package listed as malicious"),
      detail: interpolate(
        msg(
          "List check: {maliciousDeps} of its dependencies appear in the OSV malicious-packages list.",
        ),
        { maliciousDeps: input.maliciousDeps },
      ),
    });
  }
  return flags;
}

/** Disclosure rule: what a public page may say about scan findings is a count, never a path, id or summary. */
export function publicFindings(affected: number | null, advisories: number | null): string {
  const parts: string[] = [];
  if (affected !== null)
    parts.push(`${affected} known-vulnerable ${affected === 1 ? "dependency" : "dependencies"}`);
  if (advisories !== null)
    parts.push(`${advisories} published ${advisories === 1 ? "advisory" : "advisories"}`);
  return parts.join(" · ");
}

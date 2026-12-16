// Malware guard: content-based checks only. Nothing here reads a country, language or owner name.
// A flag is a warning to look closer, not proof; a clean result is not a guarantee.

export type GuardFlag = { id: string; label: string; detail: string };

/** Star gain in a day that counts as a spike for the activity check. */
export const SPIKE_GAIN_24H = 50;
/** An owner account younger than this is "brand new". */
export const NEW_ACCOUNT_DAYS = 30;
/** At most this many commits in 90 days counts as "no real commits". */
export const THIN_COMMITS = 3;
/** Root-file checks only fire on near-empty repos: at most this many top-level entries. */
export const BARE_ROOT = 8;

// Words that show the text is about defending against malware, not handing it out.
const DEFENSIVE = /\b(detect(ion|or|s)?|analy[sz](is|er|e)|defen[cs]e|research|removal|remover|protect(ion)?|awesome|yara|honeypot|sandbox|anti-?(cheat|malware|virus)|forensic|threat intel|cheat ?sheet)/i;

const TEXT_CHECKS: { id: string; label: string; re: RegExp }[] = [
  { id: "text-crack", label: "Offers cracked or pirated software", re: /\b(cracked|keygen|key generator|activator|nulled|warez|pre-?activated|license bypass|serial key|crack (download|free|latest|full|20\d\d))\b/i },
  { id: "text-cheat", label: "Offers game cheats or hacks", re: /\b(aimbot|wallhack|esp hack|mod menu|hwid spoofer|undetected (cheat|hack)|(roblox|fortnite|valorant|cs2|csgo|gta ?v?|minecraft|warzone|apex)\b.{0,40}\b(executor|cheat|hack|injector))\b/i },
  { id: "text-premium", label: "Promises paid features for free", re: /\b(free (premium|nitro|robux|v-?bucks)|premium (unlocked|for free)|unlock(ed)? premium|free (spotify|netflix|adobe|office) (premium|account|license))\b/i },
  { id: "text-stealer", label: "Mentions stealer or remote-access malware", re: /\b(stealer|token grabber|password grabber|crypter|fud (crypter|payload|rat)|rat builder|remote access trojan|hvnc|clipper malware|ransomware builder)\b/i },
  { id: "text-archive", label: "Points to a password-protected download", re: /(password[- ]protected (archive|zip|rar|7z)|\b(archive|zip|rar|7z) password\b|\bpass(word)?\s*[:=]\s*\S{3,}[^\n]{0,60}\.(zip|rar|7z)|\.(zip|rar|7z)\b[^\n]{0,60}\bpass(word)?\s*[:=]\s*\S{3,})/i },
];

/** Ids of the text patterns found in a description, topic list or README. */
export function textHits(text: string | null | undefined): string[] {
  if (!text) return [];
  const defensive = DEFENSIVE.test(text);
  return TEXT_CHECKS.filter((c) => c.re.test(text) && !(defensive && c.id !== "text-archive")).map((c) => c.id);
}

/** True for flags the hourly text pass owns (the rest come from the dossier's deeper checks). */
export const isListFlag = (id: string) => id.startsWith("text-");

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
  ownerAgeDays?: number | null | undefined;
  /** Commits in the last 90 days; null when not read. */
  commits90d?: number | null | undefined;
  /** Dependencies listed as malicious packages (OSV "MAL-" entries). */
  maliciousDeps?: number | null | undefined;
};

export function guardFlags(input: GuardInput): GuardFlag[] {
  const flags: GuardFlag[] = [];
  const listed = textHits(`${input.description ?? ""} ${input.topics.join(" ")}`);
  const readme = input.readmeHits ?? [];
  for (const c of TEXT_CHECKS) {
    const inList = listed.includes(c.id);
    if (inList || readme.includes(c.id)) {
      flags.push({ id: inList ? c.id : c.id.replace("text-", "readme-"), label: c.label, detail: `Wording check: the ${inList ? "description or topics" : "README"} matched this pattern.` });
    }
  }

  const root = input.root ?? [];
  const files = root.filter((e) => e.type === "file").map((e) => e.path);
  if (root.length > 0 && root.length <= BARE_ROOT) {
    if (files.some((f) => BINARY.test(f))) flags.push({ id: "root-binary", label: "Ships a program file with almost no source", detail: "File check: a near-empty repo with an executable or installer at the top level. FirstBlip cannot verify who built or signed it." });
    else if (files.some((f) => SCRIPT.test(f)) && root.every((e) => e.type === "file")) flags.push({ id: "root-script", label: "Only a launcher script and no source", detail: "File check: a near-empty repo whose top level holds a .bat, .cmd, .ps1 or .vbs script and no source folders." });
    if (files.some((f) => ARCHIVE.test(f))) flags.push({ id: "root-archive", label: "Ships an archive with almost no source", detail: "File check: a near-empty repo with a zip, rar or 7z download at the top level." });
    if (files.some((f) => PACKED_JS.test(f))) flags.push({ id: "root-packed", label: "Ships a packed or obfuscated script", detail: "File check: a near-empty repo with a pre-minified or obfuscated-looking script at the top level." });
  }

  if (
    (input.gain24h ?? 0) >= SPIKE_GAIN_24H &&
    input.ownerAgeDays != null && input.ownerAgeDays < NEW_ACCOUNT_DAYS &&
    input.commits90d != null && input.commits90d <= THIN_COMMITS
  ) {
    flags.push({ id: "activity-spike", label: "Star spike on a brand-new account with no real commits", detail: `Activity check: +${input.gain24h} stars in a day, an owner account under ${NEW_ACCOUNT_DAYS} days old and ${input.commits90d} commits.` });
  }

  if ((input.maliciousDeps ?? 0) > 0) {
    flags.push({ id: "osv-malicious", label: "Depends on a package listed as malicious", detail: `List check: ${input.maliciousDeps} of its dependencies appear in the OSV malicious-packages list.` });
  }
  return flags;
}

/** Disclosure rule: what a public page may say about scan findings is a count, never a path, id or summary. */
export function publicFindings(affected: number | null, advisories: number | null): string {
  const parts: string[] = [];
  if (affected !== null) parts.push(`${affected} known-vulnerable ${affected === 1 ? "dependency" : "dependencies"}`);
  if (advisories !== null) parts.push(`${advisories} published ${advisories === 1 ? "advisory" : "advisories"}`);
  return parts.join(" · ");
}

// Mobile app safety: what an Android or iOS app's own config files show about cleartext traffic,
// debug builds, backups, exported components, release signing and the Android target API level.
// Part of the per-language chapter of the technology-watch plan, after C and C++.
// Client-safe pure rules over public files read live when a dossier opens and never stored. Text
// patterns only: nothing is built, installed or run. Nothing here feeds any score or flag.
// Counts only on public pages: file paths, component names and line contents are never returned.
// "No evidence found" never means unsafe, and "Not seen" never means safe.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

import type { CheckState } from "./buildsec";

export type MobileKind = "manifest" | "netconfig" | "gradle" | "plist" | "entitlements";
export type MobileFile = { path: string; kind: MobileKind; text: string };

export type MobileCheck = {
  id: "cleartext" | "debuggable" | "backup" | "exported" | "release-signing" | "target-sdk";
  label: string;
  what: string;
  state: CheckState;
  word: string;
  detail: string;
};

// ---- finding the files ----------------------------------------------------------------------------

/** Tests, examples, vendored, generated and dependency code, plus debug-only source sets. */
export const SKIP_PATH =
  /(?:^|\/)(?:tests?|__tests__|androidTest|testdata|fixtures?|examples?|samples?|demo|vendor|third[_-]party|thirdparty|node_modules|Pods|Carthage|DerivedData|build|out|generated|debug)(?:\/|$)|\.(?:framework|xcframework|bundle|appex)\//i;

const MANIFEST = /(?:^|\/)AndroidManifest\.xml$/;
const NETCONFIG = /(?:^|\/)res\/xml\/[^/]*network[^/]*\.xml$/i;
const GRADLE = /(?:^|\/)(?:build\.gradle(?:\.kts)?|libs\.versions\.toml)$/;
const PLIST = /(?:^|\/)Info\.plist$/;
const ENTITLEMENTS = /\.entitlements$/;

/** Android build variants (debug, canary, benchmark…) live in src/<variant>/; only src/main counts. */
const VARIANT = /(?:^|\/)src\/(?!main\/)[^/]+\//;
const BENCHMARK = /(?:^|\/)(?:benchmarks?|baseline-profile|macrobenchmark|microbenchmark)(?:\/|$)/i;

export const LIMITS = {
  manifest: 10,
  netconfig: 5,
  gradle: 12,
  plist: 10,
  entitlements: 5,
} as const;

export type MobileCandidates = Record<MobileKind, string[]> & { android: number; ios: number };

/** Config files of the repo's own Android and iOS apps, shallowest first, capped per kind. */
export function mobileCandidates(paths: string[]): MobileCandidates {
  const out: Record<MobileKind, string[]> = {
    manifest: [],
    netconfig: [],
    gradle: [],
    plist: [],
    entitlements: [],
  };
  for (const p of paths) {
    if (SKIP_PATH.test(p) || BENCHMARK.test(p)) continue;
    if ((MANIFEST.test(p) || NETCONFIG.test(p)) && VARIANT.test(p)) continue;
    if (MANIFEST.test(p)) out.manifest.push(p);
    else if (NETCONFIG.test(p)) out.netconfig.push(p);
    else if (GRADLE.test(p)) out.gradle.push(p);
    else if (PLIST.test(p)) out.plist.push(p);
    else if (ENTITLEMENTS.test(p)) out.entitlements.push(p);
  }
  const depth = (p: string) => p.split("/").length;
  const capped = (k: MobileKind) =>
    out[k].sort((a, b) => depth(a) - depth(b) || a.localeCompare(b)).slice(0, LIMITS[k]);
  const android = out.manifest.length;
  const ios = out.plist.length + out.entitlements.length;
  // Gradle files only matter for Android apps; a Java or Kotlin library alone isn't a mobile app.
  return {
    manifest: capped("manifest"),
    netconfig: capped("netconfig"),
    gradle: android > 0 ? capped("gradle") : [],
    plist: capped("plist"),
    entitlements: capped("entitlements"),
    android,
    ios,
  };
}

// ---- reading the files ----------------------------------------------------------------------------

/** XML and Gradle comments removed, so commented-out settings don't count. */
export function stripXmlComments(src: string): string {
  return src.replace(/<!--[\s\S]*?-->/g, " ");
}
export function stripGradleComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
}

const plistTrue = (key: string) => new RegExp(`<key>\\s*${key}\\s*</key>\\s*<true\\s*/>`, "i");

/** Cleartext (plain http) allowed everywhere, or only for some domains. */
export function cleartext(f: MobileFile): "all" | "some" | null {
  if (f.kind === "manifest")
    return /android:usesCleartextTraffic\s*=\s*"true"/i.test(stripXmlComments(f.text))
      ? "all"
      : null;
  if (f.kind === "netconfig") {
    const t = stripXmlComments(f.text);
    if (/<base-config\b[^>]*cleartextTrafficPermitted\s*=\s*"true"/i.test(t)) return "all";
    if (/<domain-config\b[^>]*cleartextTrafficPermitted\s*=\s*"true"/i.test(t)) return "some";
    return null;
  }
  if (f.kind === "plist") {
    const t = stripXmlComments(f.text);
    if (plistTrue("NSAllowsArbitraryLoads").test(t)) return "all";
    if (
      plistTrue("NS(?:Temporary)?ExceptionAllowsInsecureHTTPLoads").test(t) ||
      plistTrue("NSAllowsArbitraryLoadsInWebContent").test(t) ||
      plistTrue("NSAllowsArbitraryLoadsForMedia").test(t)
    )
      return "some";
  }
  return null;
}

/** The body of each `release { ... }` block in a Gradle file, braces balanced. */
export function releaseBlocks(src: string): string[] {
  const s = stripGradleComments(src);
  const out: string[] = [];
  const re = /(?:^|[\s{(])(?:release|getByName\(\s*"release"\s*\)|named\(\s*"release"\s*\))\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < s.length && depth > 0; i++) {
      if (s[i] === "{") depth++;
      else if (s[i] === "}") depth--;
    }
    out.push(s.slice(start, i - 1));
  }
  return out;
}

export function debuggable(f: MobileFile): "on" | "dev-entitlement" | null {
  if (f.kind === "manifest")
    return /android:debuggable\s*=\s*"true"/i.test(stripXmlComments(f.text)) ? "on" : null;
  if (f.kind === "gradle")
    return releaseBlocks(f.text).some((b) =>
      /\b(?:isDebuggable\s*=|debuggable\s*=?)\s*true\b/.test(b),
    )
      ? "on"
      : null;
  if (f.kind === "entitlements")
    return plistTrue("get-task-allow").test(stripXmlComments(f.text)) ? "dev-entitlement" : null;
  return null;
}

const DEBUG_SIGNING =
  /signingConfig\s*=?\s*signingConfigs\s*(?:\.\s*debug\b|\.getByName\(\s*"debug"\s*\)|\[\s*["']debug["']\s*\])/;
const OTHER_SIGNING =
  /signingConfig\s*=?\s*signingConfigs\s*(?:\.\s*(?!debug\b)\w+|\.getByName\(\s*"(?!debug")[^"]+"\s*\)|\[\s*["'](?!debug["'])[^"']+["']\s*\])/;

/**
 * Release builds signed with the debug key (the React Native template does this until changed).
 * "fallback" when the same release block also names its own key, so debug is only used when that
 * key isn't configured, as on contributors' machines.
 */
export function debugSignedRelease(f: MobileFile): "only" | "fallback" | null {
  if (f.kind !== "gradle") return null;
  let out: "only" | "fallback" | null = null;
  for (const b of releaseBlocks(f.text)) {
    if (!DEBUG_SIGNING.test(b)) continue;
    if (!OTHER_SIGNING.test(b)) return "only";
    out = "fallback";
  }
  return out;
}

export function backup(f: MobileFile): "off" | "rules" | "on" | null {
  if (f.kind !== "manifest") return null;
  const t = stripXmlComments(f.text);
  const app = t.match(/<application\b[^>]*>/i)?.[0];
  if (!app) return null;
  if (/android:allowBackup\s*=\s*"false"/i.test(app)) return "off";
  if (/android:(?:dataExtractionRules|fullBackupContent)\s*=\s*"@/i.test(app)) return "rules";
  if (/android:allowBackup\s*=\s*"true"/i.test(app)) return "on";
  return null;
}

/** Components marked exported with no permission guarding them; the launcher activity is left out. */
export function exportedComponents(f: MobileFile): { other: number; providers: number } {
  const res = { other: 0, providers: 0 };
  if (f.kind !== "manifest") return res;
  const t = stripXmlComments(f.text);
  const re = /<(activity-alias|activity|service|receiver|provider)\b([^>]*?)(\/?)>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const [, tag, attrs, selfClose] = m;
    if (!/android:exported\s*=\s*"true"/i.test(attrs!)) continue;
    if (/android:(?:permission|readPermission|writePermission)\s*=/i.test(attrs!)) continue;
    let body = "";
    if (!selfClose) {
      const end = t.indexOf(`</${tag}`, re.lastIndex);
      body = end > 0 ? t.slice(re.lastIndex, end) : "";
    }
    if (
      /android\.intent\.category\.LAUNCHER|android\.intent\.category\.LEANBACK_LAUNCHER/.test(body)
    )
      continue;
    if (tag!.toLowerCase() === "provider") res.providers++;
    else res.other++;
  }
  return res;
}

/** Numeric target API levels written in Gradle files, version catalogs or the manifest. */
export function targetSdks(f: MobileFile): number[] {
  const t =
    f.kind === "manifest"
      ? stripXmlComments(f.text)
      : f.kind === "gradle"
        ? stripGradleComments(f.text)
        : "";
  if (!t) return [];
  const re =
    f.kind === "manifest"
      ? /android:targetSdkVersion\s*=\s*"(\d{2})"/g
      : /\btarget(?:Sdk(?:Version)?|SdkVersion)\b\s*(?:=|\(|:)?\s*["']?(\d{2})\b|^\s*[\w.]*[Ss]dk[-_.]target\s*=\s*"(\d{2})"/gm;
  return [...t.matchAll(re)].map((m) => Number(m[1] ?? m[2])).filter((n) => n >= 14 && n <= 60);
}

// ---- the panel ------------------------------------------------------------------------------------

/** The level Google Play has required for new apps and app updates since 31 Aug 2026 (phones). */
export const PLAY_TARGET = 36;

export type MobileInput = {
  /** null when the file list couldn't be read. */
  paths: string[] | null;
  truncated: boolean;
  files: MobileFile[];
  candidates: MobileCandidates | null;
};

export type MobileSafety = {
  checked: boolean;
  /** False when the repo has no Android manifest, Info.plist or entitlements file of its own. */
  applies: boolean;
  truncated: boolean;
  platforms: { android: boolean; ios: boolean };
  read: Record<MobileKind, number>;
  checks: MobileCheck[];
};

const WORD = {
  evidence: msg("Evidence found"),
  partial: msg("Partly"),
  noEvidence: msg("No evidence found"),
  review: msg("Pattern to review"),
  notSeen: msg("Not seen"),
  none: msg("Not checked"),
  na: msg("Doesn't apply"),
};

export function mobileSafety(input: MobileInput): MobileSafety {
  const c = input.candidates;
  const by = (k: MobileKind) => input.files.filter((f) => f.kind === k);
  const read = {
    manifest: by("manifest").length,
    netconfig: by("netconfig").length,
    gradle: by("gradle").length,
    plist: by("plist").length,
    entitlements: by("entitlements").length,
  };
  const unread = input.paths === null;
  const android = (c?.android ?? 0) > 0;
  const ios = (c?.ios ?? 0) > 0;
  const applies = !unread && (android || ios);
  const base = {
    checked: !unread,
    applies,
    truncated: input.truncated,
    platforms: { android, ios },
    read,
  };

  const defs: Pick<MobileCheck, "id" | "label" | "what">[] = [
    {
      id: "cleartext",
      label: msg("Plain http traffic"),
      what: msg(
        "Whether the app lets itself send data over unencrypted http: usesCleartextTraffic or a network security config on Android, App Transport Security exceptions in Info.plist on iOS.",
      ),
    },
    {
      id: "debuggable",
      label: msg("Debug switches in release"),
      what: msg(
        "android:debuggable in the manifest or debuggable in a Gradle release build, which lets anyone attach a debugger, and the iOS get-task-allow entitlement checked into the repo.",
      ),
    },
    {
      id: "backup",
      label: msg("App data backup"),
      what: msg(
        "Whether Android may copy the app's private data into backups and device transfers. Turning it off, or listing what may be backed up, keeps tokens and databases out of them.",
      ),
    },
    {
      id: "exported",
      label: msg("Open entry points"),
      what: msg(
        "Activities, services, receivers and content providers marked exported with no permission, so any other app on the phone can start or query them. The launcher screen is left out.",
      ),
    },
    {
      id: "release-signing",
      label: msg("Release signed with the debug key"),
      what: msg(
        "A Gradle release build that uses the debug signing config. The debug key is public on every developer machine, so builds signed with it can be imitated.",
      ),
    },
    {
      id: "target-sdk",
      label: msg("Android target API level"),
      what: msg(
        "The Android version the app is built for. Newer targets switch on newer platform protections, and Google Play has required API level 36 for new apps and updates since 31 Aug 2026.",
      ),
    },
  ];

  if (unread)
    return {
      ...base,
      checks: defs.map((d) => ({
        ...d,
        state: "none",
        word: WORD.none,
        detail: msg("Couldn't read the file list"),
      })),
    };
  if (!applies)
    return {
      ...base,
      checks: defs.map((d) => ({
        ...d,
        state: "na",
        word: WORD.na,
        detail: msg("No Android manifest or iOS Info.plist outside tests and examples"),
      })),
    };

  const files = input.files;
  const manifests = by("manifest");
  const gradle = by("gradle");
  const androidOnly = (d: (typeof defs)[number]): MobileCheck | null =>
    android
      ? null
      : { ...d, state: "na", word: WORD.na, detail: msg("No Android app in this repo") };
  const notSeen = (d: (typeof defs)[number], detail: string): MobileCheck => ({
    ...d,
    state: "good",
    word: WORD.notSeen,
    detail,
  });
  const readLine = interpolate(
    msg("Manifests read: {m} · Gradle files read: {g} · Info.plist read: {p}"),
    {
      m: read.manifest,
      g: read.gradle,
      p: read.plist,
    },
  );
  const checks: MobileCheck[] = [];

  // 1. Cleartext
  let all = 0;
  let some = 0;
  for (const f of files) {
    const r = cleartext(f);
    if (r === "all") all++;
    else if (r === "some") some++;
  }
  checks.push(
    all + some === 0
      ? notSeen(defs[0]!, readLine)
      : {
          ...defs[0]!,
          state: all > 0 ? "review" : "partial",
          word: all > 0 ? WORD.review : WORD.partial,
          detail: interpolate(
            msg("Files that allow it everywhere: {a} · for some domains only: {s}"),
            {
              a: all,
              s: some,
            },
          ),
        },
  );

  // 2. Debuggable
  let on = 0;
  let dev = 0;
  for (const f of files) {
    const r = debuggable(f);
    if (r === "on") on++;
    else if (r === "dev-entitlement") dev++;
  }
  checks.push(
    on + dev === 0
      ? notSeen(defs[1]!, readLine)
      : {
          ...defs[1]!,
          state: on > 0 ? "review" : "partial",
          word: on > 0 ? WORD.review : WORD.partial,
          detail: interpolate(
            msg("Release or manifest debug switches: {on} · iOS debug entitlements: {dev}"),
            {
              on,
              dev,
            },
          ),
        },
  );

  // 3. Backup (Android only)
  const bk = manifests.map(backup).filter(Boolean);
  checks.push(
    androidOnly(defs[2]!) ??
      (bk.length === 0
        ? {
            ...defs[2]!,
            state: "none",
            word: WORD.noEvidence,
            detail: msg("Not set in the manifests read; Android allows backup by default"),
          }
        : bk.includes("on")
          ? {
              ...defs[2]!,
              state: "partial",
              word: WORD.partial,
              detail: msg("Backup switched on with no rules for what it may copy"),
            }
          : {
              ...defs[2]!,
              state: "good",
              word: WORD.evidence,
              detail: bk.includes("off")
                ? msg("Backup switched off")
                : msg("Backup rules say what may be copied"),
            }),
  );

  // 4. Exported components (Android only)
  let other = 0;
  let providers = 0;
  for (const f of manifests) {
    const r = exportedComponents(f);
    other += r.other;
    providers += r.providers;
  }
  checks.push(
    androidOnly(defs[3]!) ??
      (other + providers === 0
        ? notSeen(defs[3]!, interpolate(msg("Manifests read: {n}"), { n: read.manifest }))
        : {
            ...defs[3]!,
            state: providers > 0 ? "review" : "partial",
            word: providers > 0 ? WORD.review : WORD.partial,
            detail: interpolate(
              msg("Exported with no permission: {n} · of them content providers: {p}"),
              { n: other + providers, p: providers },
            ),
          }),
  );

  // 5. Debug-signed release (Android only)
  const signing = gradle.map(debugSignedRelease);
  const only = signing.filter((x) => x === "only").length;
  const fallback = signing.filter((x) => x === "fallback").length;
  checks.push(
    androidOnly(defs[4]!) ??
      (gradle.length === 0
        ? {
            ...defs[4]!,
            state: "none",
            word: WORD.none,
            detail: msg("No Gradle file could be read"),
          }
        : only > 0
          ? {
              ...defs[4]!,
              state: "review",
              word: WORD.review,
              detail: interpolate(msg("Gradle files that sign release with the debug key: {n}"), {
                n: only,
              }),
            }
          : fallback > 0
            ? {
                ...defs[4]!,
                state: "partial",
                word: WORD.partial,
                detail: interpolate(
                  msg(
                    "Gradle files that fall back to the debug key when no release key is set: {n}",
                  ),
                  { n: fallback },
                ),
              }
            : notSeen(defs[4]!, interpolate(msg("Gradle files read: {n}"), { n: gradle.length }))),
  );

  // 6. Target API level (Android only). The highest number written is taken as the app's.
  const levels = [...manifests, ...gradle].flatMap(targetSdks);
  const top = levels.length ? Math.max(...levels) : null;
  checks.push(
    androidOnly(defs[5]!) ??
      (top === null
        ? {
            ...defs[5]!,
            state: "none",
            word: WORD.noEvidence,
            detail: msg("No target level written as a number in the files read"),
          }
        : {
            ...defs[5]!,
            state: top >= PLAY_TARGET ? "good" : top === PLAY_TARGET - 1 ? "partial" : "review",
            word:
              top >= PLAY_TARGET
                ? WORD.evidence
                : top === PLAY_TARGET - 1
                  ? WORD.partial
                  : WORD.review,
            detail: interpolate(msg("Targets API level {n}"), { n: top }),
          }),
  );

  return { ...base, checks };
}

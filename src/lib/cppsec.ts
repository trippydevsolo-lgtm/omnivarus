// C and C++ memory safety: what a repo's build files, CI workflows and a sample of its sources show
// about sanitizers, fuzzing, static analysis, compiler hardening, warnings and length-unchecked calls.
// Part of the per-language chapter of the technology-watch plan, after containers and infrastructure.
// Client-safe pure rules over public files read live when a dossier opens and never stored. Text
// patterns only: nothing is compiled or run. Nothing here feeds any score or flag.
// Counts only on public pages: file paths, line contents and function sites are never returned.
// "No evidence found" never means unsafe, and "Not seen" never means safe.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

import type { CheckState } from "./buildsec";

export type CppKind = "build" | "workflow" | "source";
export type CppFile = { path: string; kind: CppKind; text: string };

export type CppCheck = {
  id: "sanitizers" | "fuzzing" | "static" | "hardening" | "warnings" | "unsafe-calls";
  label: string;
  what: string;
  state: CheckState;
  word: string;
  detail: string;
};

// ---- finding the files ----------------------------------------------------------------------------

/** Tests, examples, vendored and generated code: left out of the source sample. */
export const SKIP_PATH =
  /(?:^|\/)(?:tests?|__tests__|testdata|test-data|fixtures?|examples?|samples?|demo|vendor|third[_-]party|thirdparty|external|extern|deps|node_modules|build|out|generated)(?:\/|$)/i;

const SOURCE = /\.(?:c|cc|cpp|cxx|c\+\+)$/i;
const HEADER = /\.(?:h|hh|hpp|hxx)$/i;
const BUILD =
  /(?:^|\/)(?:CMakeLists\.txt|[\w.-]+\.cmake|CMakePresets\.json|Makefile|GNUmakefile|[\w.-]+\.mk|Makefile\.am|configure\.ac|configure\.in|meson\.build|meson_options\.txt|BUILD|BUILD\.bazel|\.bazelrc|[\w.-]+\.bzl|SConstruct|xmake\.lua|premake5\.lua|build\.zig|conanfile\.(?:py|txt)|vcpkg\.json)$/i;
const WORKFLOW = /^\.github\/workflows\/[^/]+\.ya?ml$/i;
/** Files and folders whose names alone show a fuzzing setup. */
const FUZZ_PATH =
  /(?:^|\/)(?:fuzz|fuzzing|fuzzers?|oss-fuzz|\.clusterfuzzlite)(?:\/|$)|(?:^|\/)[\w-]*_?fuzz(?:er)?[\w-]*\.(?:c|cc|cpp|cxx)$/i;
/** Config files whose presence shows a static analyzer is set up. */
const ANALYZER_FILE =
  /(?:^|\/)(?:\.clang-tidy|\.cppcheck|cppcheck\.cfg|\.codechecker\.json|\.pvs-studio|\.sonarcloud\.properties|sonar-project\.properties)$/i;

export const LIMITS = { build: 20, workflow: 25, source: 40 } as const;
/** At least this many C or C++ source files outside tests before the panel applies. */
export const MIN_SOURCES = 3;

export type CppCandidates = Record<CppKind, string[]> & {
  sources: number;
  headers: number;
  fuzzPaths: number;
  analyzerFiles: number;
};

/** Build files (root first), workflows and an evenly spread source sample, capped per kind. */
export function cppCandidates(paths: string[]): CppCandidates {
  const build: string[] = [];
  const workflow: string[] = [];
  const source: string[] = [];
  let headers = 0;
  let fuzzPaths = 0;
  let analyzerFiles = 0;
  for (const p of paths) {
    if (WORKFLOW.test(p)) {
      workflow.push(p);
      continue;
    }
    if (FUZZ_PATH.test(p)) fuzzPaths++;
    if (ANALYZER_FILE.test(p)) analyzerFiles++;
    if (SKIP_PATH.test(p)) continue;
    if (BUILD.test(p)) build.push(p);
    else if (SOURCE.test(p)) source.push(p);
    else if (HEADER.test(p)) headers++;
  }
  // Shallow build files first: the root CMakeLists or Makefile usually holds the project-wide flags.
  const depth = (p: string) => p.split("/").length;
  build.sort((a, b) => depth(a) - depth(b) || a.localeCompare(b));
  return {
    build: build.slice(0, LIMITS.build),
    workflow: workflow.slice(0, LIMITS.workflow),
    source: spread(source, LIMITS.source),
    sources: source.length,
    headers,
    fuzzPaths,
    analyzerFiles,
  };
}

/** Up to n items picked evenly across the list, so one folder doesn't fill the sample. */
export function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  const step = items.length / n;
  return Array.from({ length: n }, (_, i) => items[Math.floor(i * step)]!);
}

// ---- reading the files ----------------------------------------------------------------------------

const SANITIZER =
  /-fsanitize=(?:[\w,-]*\b)?(?:address|undefined|memory|thread|leak|hwaddress)\b|\b(?:ASAN|UBSAN|MSAN|TSAN)\b|\bsanitizers?:\s|ENABLE_SANITIZER|USE_SANITIZER|\bwith[-_]sanitizers?\b|\bb_sanitize\b/i;
/** libFuzzer entry points and fuzzing services named in workflows or build files. */
const FUZZ_TEXT =
  /\bLLVMFuzzerTestOneInput\b|-fsanitize=[\w,-]*fuzzer|google\/oss-fuzz|oss-fuzz\/infra\/cifuzz|google\/clusterfuzzlite|\bafl-(?:fuzz|clang|gcc)\b|\bhonggfuzz\b|\bcargo fuzz\b/i;
const CODEQL_INIT = /github\/codeql-action\/init@/i;
const CODEQL_LANG = /languages?:\s*["'[]?[^\n]*\b(?:c-cpp|cpp|c)\b/i;
const STATIC_TOOL =
  /\bclang-tidy\b|\bcppcheck\b|\bscan-build\b|\bcov-build\b|\bcoverity\b|\bfacebook\/infer\b|\binfer run\b|\bflawfinder\b|\bpvs-studio\b|\bCodeChecker\b|\bsonar-scanner\b|\bsemgrep\b/i;

/** Hardening options a build can set, each counted once per repo. */
const HARDENING: [string, RegExp][] = [
  ["stack-protector", /-fstack-protector(?:-strong|-all)\b|\/GS\b/],
  ["fortify", /_FORTIFY_SOURCE\b/],
  [
    "pie",
    /-f?pie\b|-fPIE\b|POSITION_INDEPENDENT_CODE\s+(?:ON|TRUE|1)\b|\b(?:b_pie|pie)\s*=\s*true\b|\/DYNAMICBASE\b/i,
  ],
  ["relro", /-z,?\s*relro\b|-z,?\s*now\b|\brelro\b/],
  ["cf-protection", /-fcf-protection\b|\/guard:cf\b|-mbranch-protection\b/],
  ["stack-clash", /-fstack-clash-protection\b/],
  ["lib-assertions", /_GLIBCXX_ASSERTIONS\b|_LIBCPP_HARDENING_MODE\b|_LIBCPP_ENABLE_ASSERTIONS\b/],
];

const WARN_ALL = /(?:^|[\s"'(;=])-Wall\b|\/W[34]\b|\/Wall\b|\bwarning_level\s*=\s*['"]?[23]\b/;
const WARN_EXTRA =
  /(?:^|[\s"'(;=])-Wextra\b|(?:^|[\s"'(;=])-Wpedantic\b|(?:^|[\s"'(;=])-pedantic\b|\bwarning_level\s*=\s*['"]?3\b|\/W4\b/;
const WARN_ERROR =
  /(?:^|[\s"'(;=])-Werror(?:\b|=)|\/WX\b|\bwerror\s*=\s*true\b|COMPILE_WARNING_AS_ERROR\b/;
const WARN_FORMAT = /-Wformat-security\b|-Werror=format-security\b|-Wformat=2\b/;

/** Calls with no length limit. gets() was removed from C11 because it can't be used safely. */
const UNSAFE: [string, RegExp][] = [
  ["gets", /(?<![\w.>:])gets\s*\(/g],
  ["strcpy", /(?<![\w.>:])(?:strcpy|wcscpy|lstrcpy[AW]?|_mbscpy)\s*\(/g],
  ["strcat", /(?<![\w.>:])(?:strcat|wcscat|lstrcat[AW]?|_mbscat)\s*\(/g],
  ["sprintf", /(?<![\w.>:])(?:sprintf|vsprintf|swprintf)\s*\(/g],
];

/** Strips // and /* *\/ comments and string literals so commented-out or quoted calls don't count. */
export function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""');
}

/** Length-unchecked calls in one source file, by function family. */
export function unsafeCalls(src: string): Record<string, number> {
  const s = stripComments(src);
  const out: Record<string, number> = {};
  for (const [k, re] of UNSAFE) {
    const n = s.match(re)?.length ?? 0;
    if (n > 0) out[k] = n;
  }
  return out;
}

export function hardeningFlags(text: string): string[] {
  return HARDENING.filter(([, re]) => re.test(text)).map(([k]) => k);
}

export function warningFlags(text: string): string[] {
  const out: string[] = [];
  if (WARN_ALL.test(text)) out.push("all");
  if (WARN_EXTRA.test(text)) out.push("extra");
  if (WARN_ERROR.test(text)) out.push("error");
  if (WARN_FORMAT.test(text)) out.push("format");
  return out;
}

export const hasSanitizer = (text: string) => SANITIZER.test(text);
export const hasFuzzText = (text: string) => FUZZ_TEXT.test(text);

/** CodeQL set up for C or C++ in a workflow (a codeql init with cpp, or with no language list). */
export function codeqlCpp(text: string): boolean {
  if (!CODEQL_INIT.test(text)) return false;
  return CODEQL_LANG.test(text) || !/languages?:/i.test(text);
}
export const hasStaticTool = (text: string) => STATIC_TOOL.test(text);

// ---- the panel ------------------------------------------------------------------------------------

export type CppInput = {
  /** null when the file list couldn't be read. */
  paths: string[] | null;
  truncated: boolean;
  files: CppFile[];
  candidates: CppCandidates | null;
};

export type CppSafety = {
  checked: boolean;
  /** False when the repo has too little C or C++ outside tests for the panel to apply. */
  applies: boolean;
  truncated: boolean;
  /** C and C++ source files outside tests, examples and vendored code. */
  sources: number;
  read: Record<CppKind, number>;
  /** Lines in the sampled source files, to put the call count in proportion. */
  sampledLines: number;
  checks: CppCheck[];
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

const HARDENING_NAMES: Record<string, string> = {
  "stack-protector": msg("stack protector"),
  fortify: "_FORTIFY_SOURCE",
  pie: "PIE",
  relro: "RELRO",
  "cf-protection": msg("control-flow protection"),
  "stack-clash": msg("stack clash protection"),
  "lib-assertions": msg("library assertions"),
};

export function cppSafety(input: CppInput): CppSafety {
  const by = (k: CppKind) => input.files.filter((f) => f.kind === k);
  const build = by("build");
  const workflows = by("workflow");
  const sources = by("source");
  const read = { build: build.length, workflow: workflows.length, source: sources.length };
  const sampledLines = sources.reduce((n, f) => n + f.text.split("\n").length, 0);
  const total = input.candidates?.sources ?? 0;
  const unread = input.paths === null;
  const applies = !unread && total >= MIN_SOURCES;
  const base = {
    checked: !unread,
    applies,
    truncated: input.truncated,
    sources: total,
    read,
    sampledLines,
  };

  const defs: Pick<CppCheck, "id" | "label" | "what">[] = [
    {
      id: "sanitizers",
      label: msg("Sanitizers in builds or CI"),
      what: msg(
        "AddressSanitizer, UndefinedBehaviorSanitizer or another sanitizer switched on in a build file or workflow, so memory errors crash a test run instead of shipping.",
      ),
    },
    {
      id: "fuzzing",
      label: msg("Fuzzing"),
      what: msg(
        "Fuzz targets, a fuzz folder, or OSS-Fuzz, ClusterFuzzLite, AFL or honggfuzz in a workflow or build file. Fuzzing feeds random input to find crashes before attackers do.",
      ),
    },
    {
      id: "static",
      label: msg("Static analysis"),
      what: msg(
        "CodeQL for C or C++, clang-tidy, cppcheck, Coverity, the Clang analyzer or a similar tool configured in the repo or run in a workflow.",
      ),
    },
    {
      id: "hardening",
      label: msg("Compiler hardening"),
      what: msg(
        "Build options that make memory bugs harder to exploit: stack protector, _FORTIFY_SOURCE, PIE, RELRO, control-flow protection, stack clash protection and standard-library assertions.",
      ),
    },
    {
      id: "warnings",
      label: msg("Compiler warnings"),
      what: msg(
        "-Wall and -Wextra (or /W4) turned on, warnings treated as errors, and format-string warnings, so risky code stops the build.",
      ),
    },
    {
      id: "unsafe-calls",
      label: msg("Calls with no length limit"),
      what: msg(
        "gets, strcpy, strcat and sprintf in a sample of the repo's own C and C++ files. They write without checking the buffer size; gets can't be used safely at all.",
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
        detail: interpolate(msg("C and C++ source files outside tests and examples: {n}"), {
          n: total,
        }),
      })),
    };

  const config = [...build, ...workflows];
  const cfgText = config.map((f) => f.text);
  const c = input.candidates!;
  const checks: CppCheck[] = [];
  const evidence = (d: (typeof defs)[number], detail: string): CppCheck => ({
    ...d,
    state: "good",
    word: WORD.evidence,
    detail,
  });
  const noEvidence = (d: (typeof defs)[number]): CppCheck => ({
    ...d,
    state: "none",
    word: WORD.noEvidence,
    detail: interpolate(msg("Build files read: {b} · workflows read: {w}"), {
      b: build.length,
      w: workflows.length,
    }),
  });

  // 1. Sanitizers
  const san = config.filter((f) => hasSanitizer(f.text)).length;
  checks.push(
    san > 0
      ? evidence(defs[0]!, interpolate(msg("Files that switch on a sanitizer: {n}"), { n: san }))
      : noEvidence(defs[0]!),
  );

  // 2. Fuzzing
  const fuzzFiles = config.filter((f) => hasFuzzText(f.text)).length;
  const fuzzSrc = sources.filter((f) => hasFuzzText(f.text)).length;
  checks.push(
    c.fuzzPaths + fuzzFiles + fuzzSrc > 0
      ? evidence(
          defs[1]!,
          interpolate(msg("Fuzz files or folders: {p} · build files or workflows that fuzz: {f}"), {
            p: c.fuzzPaths + fuzzSrc,
            f: fuzzFiles,
          }),
        )
      : noEvidence(defs[1]!),
  );

  // 3. Static analysis
  const codeql = workflows.some((f) => codeqlCpp(f.text));
  const tools = config.filter((f) => hasStaticTool(f.text)).length + c.analyzerFiles;
  checks.push(
    codeql || tools > 0
      ? evidence(
          defs[2]!,
          [
            codeql ? msg("CodeQL for C/C++") : null,
            tools > 0 ? interpolate(msg("other analyzer files or steps: {n}"), { n: tools }) : null,
          ]
            .filter(Boolean)
            .join(" · "),
        )
      : noEvidence(defs[2]!),
  );

  // 4. Hardening
  const flags = new Set(cfgText.flatMap(hardeningFlags));
  checks.push(
    flags.size === 0
      ? noEvidence(defs[3]!)
      : {
          ...defs[3]!,
          state: flags.size >= 3 ? "good" : "partial",
          word: flags.size >= 3 ? WORD.evidence : WORD.partial,
          detail: interpolate(msg("{n} of 7 set: {list}"), {
            n: flags.size,
            list: HARDENING.map(([k]) => k)
              .filter((k) => flags.has(k))
              .map((k) => HARDENING_NAMES[k] ?? k)
              .join(", "),
          }),
        },
  );

  // 5. Warnings
  const warn = new Set(cfgText.flatMap(warningFlags));
  const WARN_NAMES: Record<string, string> = {
    all: "-Wall",
    extra: "-Wextra",
    error: msg("warnings as errors"),
    format: msg("format-string warnings"),
  };
  checks.push(
    warn.size === 0
      ? noEvidence(defs[4]!)
      : {
          ...defs[4]!,
          state: warn.has("all") && (warn.has("extra") || warn.has("error")) ? "good" : "partial",
          word:
            warn.has("all") && (warn.has("extra") || warn.has("error"))
              ? WORD.evidence
              : WORD.partial,
          detail: (["all", "extra", "error", "format"] as const)
            .filter((w) => warn.has(w))
            .map((w) => WARN_NAMES[w])
            .join(", "),
        },
  );

  // 6. Length-unchecked calls in the sample
  const tally: Record<string, number> = {};
  let filesWith = 0;
  for (const f of sources) {
    const u = unsafeCalls(f.text);
    if (Object.keys(u).length) filesWith++;
    for (const [k, n] of Object.entries(u)) tally[k] = (tally[k] ?? 0) + n;
  }
  const calls = Object.values(tally).reduce((a, b) => a + b, 0);
  const per1k = sampledLines > 0 ? Math.round((calls / sampledLines) * 10000) / 10 : 0;
  checks.push(
    sources.length === 0
      ? { ...defs[5]!, state: "none", word: WORD.none, detail: msg("No source file could be read") }
      : calls === 0
        ? {
            ...defs[5]!,
            state: "good",
            word: WORD.notSeen,
            detail: interpolate(msg("Source files sampled: {n} of {total}"), {
              n: sources.length,
              total,
            }),
          }
        : {
            ...defs[5]!,
            state: tally["gets"] ? "review" : per1k >= 1 ? "review" : "partial",
            word: tally["gets"] || per1k >= 1 ? WORD.review : WORD.partial,
            detail: interpolate(
              msg(
                "{calls} calls in {files} of {n} sampled files ({per1k} per 1,000 lines): {list}",
              ),
              {
                calls,
                files: filesWith,
                n: sources.length,
                per1k,
                list: Object.entries(tally)
                  .map(([k, n]) => `${k} ${n}`)
                  .join(", "),
              },
            ),
          },
  );

  return { ...base, checks };
}

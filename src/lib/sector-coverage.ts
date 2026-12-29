// How deep Omnivarus's safety checks go for each sector, shown on dossiers. Display only: it never
// changes a score, label, Call or flag. Written by hand from what each panel actually reads; when a
// panel's scope changes, update the sector rows that name it (the test checks every sector has one).
import { msg } from "@/i18n/messages";
import type { FitId } from "@/lib/fit";
import { SECTOR_NAMES } from "@/lib/sectors";

/**
 * deep: at least one panel is built for this sector's main risk.
 * standard: the checks every repo gets fit the sector, but nothing goes deeper.
 * basic: the sector's main risk is something Omnivarus doesn't check at all.
 */
export type CoverageLevel = "deep" | "standard" | "basic";

/** Panels a sector row can point to: the adaptive panels, plus the scanner. */
export type CoveragePanel = FitId | "qday";

export type SectorCoverage = {
  level: CoverageLevel;
  /** Panels that go deeper for this sector (they still only show when the repo's files match). */
  panels: CoveragePanel[];
  /** What the deeper checks add, in one line. Empty for standard and basic rows without extras. */
  adds: string;
  /** The sector's main risks that no Omnivarus check reads. Always set: every sector has some. */
  notChecked: string;
};

export const LEVEL_LABEL: Record<CoverageLevel, string> = {
  deep: msg("Deeper checks"),
  standard: msg("Standard checks"),
  basic: msg("Basic checks"),
};

export const LEVEL_MEANS: Record<CoverageLevel, string> = {
  deep: msg("At least one panel is built for this sector's main risk."),
  standard: msg(
    "The checks every repo gets fit this sector. No panel is built for its main risk yet; any extra panel covers part of it.",
  ),
  basic: msg("This sector's main risk is something Omnivarus doesn't check yet."),
};

export const UNIVERSAL = msg(
  "Every repo gets: malware and adult-content flags, OpenSSF Scorecard, CI/CD and build integrity, secrets hygiene and dependency advisories (OSV).",
);

export const SECTOR_COVERAGE: Record<string, SectorCoverage> = {
  "AI & Agents": {
    level: "deep",
    panels: ["agent", "deps"],
    adds: msg(
      "Agent frameworks and MCP SDKs, plus evidence of tool permissions, sandboxing, prompt-injection defence, audit trails, agent sign-in and human approval.",
    ),
    notChecked: msg(
      "Whether those defences work: Omnivarus never runs an agent or tests it against attacks.",
    ),
  },
  "Coding Agents": {
    level: "deep",
    panels: ["agent", "deps"],
    adds: msg(
      "Agent frameworks and MCP SDKs, plus evidence of tool permissions, sandboxing, prompt-injection defence, audit trails and human approval.",
    ),
    notChecked: msg(
      "What a coding agent, skill or plugin does on your machine with the access you give it: Omnivarus never runs one.",
    ),
  },
  LLMs: {
    level: "deep",
    panels: ["models", "agent"],
    adds: msg(
      "Model and data files: pickle-based weights that can run code when loaded, safer formats, unpickling calls and trust_remote_code=True. AI and agent security when an agent framework or MCP SDK is in the dependency list.",
    ),
    notChecked: msg(
      "What is inside a weight file, the training data and how the model behaves: nothing is downloaded, loaded or run, and weights hosted outside the repo aren't seen.",
    ),
  },
  DevTools: {
    level: "standard",
    panels: [],
    adds: "",
    notChecked: msg("What a tool does on your machine when you run it, and what it sends home."),
  },
  Frameworks: {
    level: "standard",
    panels: [],
    adds: "",
    notChecked: msg(
      "The framework's own security defaults, such as escaping, CSRF protection and safe headers.",
    ),
  },
  Rust: {
    level: "standard",
    panels: ["deps"],
    adds: "",
    notChecked: msg("unsafe blocks, build.rs scripts and lookalike crate names."),
  },
  Go: {
    level: "standard",
    panels: ["deps"],
    adds: "",
    notChecked: msg("Lookalike module paths and unsafe or cgo code."),
  },
  Python: {
    level: "deep",
    panels: ["deps"],
    adds: msg(
      "Install-time scripts in setup.py and PyPI lookalike names in requirements.txt, on top of advisories.",
    ),
    notChecked: msg(
      "pyproject.toml build hooks and lookalikes there, and risky code such as eval or loading pickles.",
    ),
  },
  TypeScript: {
    level: "deep",
    panels: ["deps"],
    adds: msg(
      "npm install scripts and npm lookalike names in the root package.json, on top of advisories.",
    ),
    notChecked: msg(
      "Scoped (@scope/name) and workspace packages, and code-level issues such as XSS.",
    ),
  },
  Web3: {
    level: "standard",
    panels: ["contracts"],
    adds: msg(
      "Smart contract project hygiene: contract tests, analyzers and fuzzers set up, audit report files (not verified) and wallet key files checked in.",
    ),
    notChecked: msg(
      "Whether the contracts are safe: Omnivarus does no contract audits and never reads what a contract does. Also deployed contracts, admin keys and upgrade rights.",
    ),
  },
  Cybersecurity: {
    level: "standard",
    panels: [],
    adds: "",
    notChecked: msg(
      "Whether a security tool's own findings are accurate, and what it does when run.",
    ),
  },
  Databases: {
    level: "standard",
    panels: ["infra"],
    adds: msg(
      "Public databases in Compose, Kubernetes or Terraform files, when the repo ships them.",
    ),
    notChecked: msg(
      "Default passwords, auth and encryption settings in the database's own config.",
    ),
  },
  "Cloud & Infra": {
    level: "deep",
    panels: ["infra"],
    adds: msg("Dockerfiles, Compose, Kubernetes workloads and Helm templates, and Terraform."),
    notChecked: msg(
      "CloudFormation, Pulumi, Ansible, Helm values files, Kubernetes RBAC and live cloud accounts.",
    ),
  },
  Frontend: {
    level: "standard",
    panels: ["deps"],
    adds: msg("npm install scripts and lookalike names when the root package.json has them."),
    notChecked: msg("XSS, Content Security Policy and other browser-side security in the code."),
  },
  Mobile: {
    level: "deep",
    panels: ["mobile"],
    adds: msg(
      "Android manifests, network config and Gradle files, iOS Info.plist and entitlements.",
    ),
    notChecked: msg(
      "The built app (APK, AAB or IPA), certificate pinning, keychain use and Xcode build settings.",
    ),
  },
  GameDev: {
    level: "standard",
    panels: ["cpp"],
    adds: msg("C and C++ memory safety when the engine has C or C++ sources."),
    notChecked: msg("C# and scripting-language code, mod and asset loading, and network code."),
  },
  "Data & Analytics": {
    level: "deep",
    panels: ["models"],
    adds: msg(
      "Model and data files: pickled models and data files that can run code when loaded, unpickling calls in the Python sample, and notebooks.",
    ),
    notChecked: msg(
      "What a notebook's cells do, data files outside the repo, and SQL or dashboard access: nothing is loaded or run.",
    ),
  },
  DevOps: {
    level: "deep",
    panels: ["infra"],
    adds: msg("Containers and infrastructure files, on top of the CI/CD checks every repo gets."),
    notChecked: msg(
      "CI systems other than GitHub Actions, repo settings Omnivarus can't see, and live deployments.",
    ),
  },
  Observability: {
    level: "deep",
    panels: ["infra"],
    adds: msg(
      "Containers and infrastructure files, such as root containers, mounted Docker sockets and open ports, on top of the CI/CD checks every repo gets.",
    ),
    notChecked: msg(
      "What data an agent or collector gathers and where it sends it, and dashboards left open without sign-in.",
    ),
  },
  "Self-hosted": {
    level: "deep",
    panels: ["infra"],
    adds: msg(
      "Dockerfiles and Compose files: root containers, mounted Docker sockets, open ports and typed-in secrets.",
    ),
    notChecked: msg("How the app handles sign-in and updates once it's running on your server."),
  },
  Systems: {
    level: "deep",
    panels: ["cpp"],
    adds: msg(
      "Sanitizers, fuzzing, static analysis, hardening flags, warnings and unchecked string calls.",
    ),
    notChecked: msg(
      "Compiled binaries and the flags they were really built with, and code past the 40-file sample.",
    ),
  },
  "Creative Coding": {
    level: "standard",
    panels: [],
    adds: "",
    notChecked: msg("Shader and sketch code, and assets loaded at run time."),
  },
  "Supply Chain": {
    level: "deep",
    panels: ["deps"],
    adds: msg(
      "This sector's own subject: Scorecard, pinned actions, signed releases and provenance, advisories and malicious packages.",
    ),
    notChecked: msg("SCITT transparency logs, and signatures on releases outside GitHub."),
  },
  "AppSec & Scanners": {
    level: "standard",
    panels: [],
    adds: "",
    notChecked: msg("Whether a scanner finds what it claims to, and its false-positive rate."),
  },
  "Identity & Crypto": {
    level: "deep",
    panels: ["identity", "qday"],
    adds: msg(
      "Passkey, token, OAuth and sign-in libraries, and Q-Day readiness for crypto libraries.",
    ),
    notChecked: msg(
      "Whether sign-in flows are safe or switched on, and crypto code a repo writes itself.",
    ),
  },
  "Formal Methods": {
    level: "basic",
    panels: [],
    adds: "",
    notChecked: msg(
      "Whether the proofs are finished and sound: unfinished steps such as sorry or admit, extra axioms, and what the proof checker really accepted. Nothing is compiled or checked.",
    ),
  },
  "Desktop Apps": {
    level: "basic",
    panels: [],
    adds: "",
    notChecked: msg(
      "Whether the app you download is built from this code: signed or notarized builds, how updates are fetched, and what the app can reach on your computer. Nothing is downloaded, installed or run.",
    ),
  },
  "Networking & VPN": {
    level: "basic",
    panels: [],
    adds: "",
    notChecked: msg(
      "What a VPN, proxy or tunnel does with the traffic it carries: whether its encryption is set up safely, whether it logs or leaks, and whether servers or node lists it points to can be trusted. Nothing is connected to or run.",
    ),
  },
};

export function sectorCoverage(sector: string | null | undefined): SectorCoverage | null {
  return sector ? (SECTOR_COVERAGE[sector] ?? null) : null;
}

/** Sectors with no coverage row (should be none; the test fails otherwise). */
export const MISSING_COVERAGE = SECTOR_NAMES.filter((s) => !SECTOR_COVERAGE[s]);

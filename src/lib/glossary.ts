// One plain-language explanation per term, shown in info pop-ups across the app.
import { msg } from "@/i18n/messages";
export const GLOSSARY = {
  momentum: {
    title: msg("Momentum"),
    body: msg(
      "One score for how fast a repo is gaining stars right now: 3 × the 1-hour change + 1.5 × the 24-hour change + 0.5 × the 7-day change, measured windows only, each capped at +100%. Recent movement counts most.",
    ),
    anchor: "momentum",
  },
  velocity: {
    title: "Velocity %",
    body: msg(
      "Star growth over a window (1 hour, 24 hours, 7 days), as a percentage of the star count at the start of that window.",
    ),
    anchor: "velocity",
  },
  estimate: {
    title: "≈ Estimates",
    body: msg(
      "A ≈ in front of a number means Omnivarus has not watched this repo long enough to measure that window, so it shows an estimate from the repo's lifetime star rate. It is replaced by the measured value automatically.",
    ),
    anchor: "velocity",
  },
  measured: {
    title: msg("Measured share"),
    body: msg(
      "The share of tracked repos whose 24-hour growth comes from two real readings a day apart, not from an estimate. It climbs as snapshots build up.",
    ),
    anchor: "snapshots",
  },
  signal: {
    title: msg("Signal label"),
    body: msg(
      "Breakout: measured growth alone reaches a momentum of 25. Climbing: momentum of 5 or more. Steady: below that. Cooling: the measured 24-hour change is negative.",
    ),
    anchor: "labels",
  },
  community: {
    title: msg("Community signals"),
    body: msg(
      "Watched by counts signed-in members watching the repo. The chips are 7-day totals of visitor opinions such as Boost, Used in prod and Great docs. They are opinions only: they never change momentum, Early Signal, Called it or any label. The Community sorts only change the order of the list.",
    ),
    anchor: "community",
  },
  early: {
    title: msg("Early Signal"),
    body: msg(
      "A 0–100 score for how likely a repo is to break out next. It blends star acceleration, fork jumps, new contributors, commit heartbeat, notable stargazers and Hacker News mentions. It is a signal, not advice, and stays hidden until a repo has 7 days of readings.",
    ),
    anchor: "early-signal",
  },
  confidence: {
    title: msg("Confidence"),
    body: msg(
      "How much the Early Signal rests on. Half comes from how long Omnivarus has watched the repo (full at 14 days), half from how many of the six signals have evidence.",
    ),
    anchor: "early-signal",
  },
  trend: {
    title: msg("Trend line"),
    body: msg(
      "The repo's recent star counts, oldest on the left. It appears once there are at least two readings.",
    ),
    anchor: "snapshots",
  },
  builderRatio: {
    title: msg("Builder ratio"),
    body: msg(
      "Forks divided by stars. A higher share suggests people are building with the code, not only bookmarking it. A clue, not proof.",
    ),
    anchor: "builder-ratio",
  },
  streak: {
    title: msg("Trending streak"),
    body: msg(
      "How many days in a row the repo gained stars, counted only on days Omnivarus took a reading.",
    ),
    anchor: "dossier",
  },
  integrity: {
    title: msg("Star integrity"),
    body: msg(
      "Three independent checks that should agree when growth is real: stars went up in 24 hours, code was committed this week, and forks are at least 2% of stars.",
    ),
    anchor: "dossier",
  },
  anomaly: {
    title: msg("Anomaly radar"),
    body: msg(
      "Patterns worth a second look, such as fast star growth with no recent commits. They are prompts to review, not evidence of manipulation.",
    ),
    anchor: "dossier",
  },
  concentration: {
    title: msg("Maintainer concentration"),
    body: msg(
      "How much of the recent commit history comes from the top one or two authors. A very high share means the project leans on few people.",
    ),
    anchor: "dossier",
  },
  pqScore: {
    title: msg("Post-quantum readiness"),
    body: msg(
      "A 0–100 score. Points come off for RSA and elliptic-curve use that a future quantum computer could break, and go on for ML-KEM and ML-DSA support. With no post-quantum algorithm or library found, the score cannot go above 50 (Not ready); with post-quantum names in only one or two files, or fewer post-quantum files than classical ones, it cannot go above 79 (In transition). It is name-based triage, not an audit.",
    ),
    anchor: "post-quantum",
  },
  avgMomentum: {
    title: msg("Median momentum"),
    body: msg(
      "The momentum score of the middle repo in this sector: half its tracked repos score higher and half lower. One runaway repo can't lift it the way it lifts an average, so it shows whether the sector as a whole is heating up. It is the same figure the Sectors page shows.",
    ),
    anchor: "momentum",
  },
  needsReview: {
    title: msg("Needs review"),
    body: msg(
      "One wording check matched this repo's README, and nothing else did. Because the repo is established (an owner account and history over a year old, no installers), it stays listed and is only marked for a closer look. The guard reads wording, not code.",
    ),
    anchor: "malware-guard",
  },
  guard: {
    title: msg("Malware guard"),
    body: msg(
      "Automatic checks on wording, top-level file names of near-empty repos, star spikes on brand-new accounts and known-malicious dependencies. It does not read or run the source code. A flag is a warning, not proof.",
    ),
    anchor: "malware-guard",
  },
  call: {
    title: msg("Call"),
    body: msg(
      "A dated prediction Omnivarus makes when a repo's Early Signal reaches 70 with confidence of 60 or more. Every call is kept, hits and misses alike, and is never edited afterwards.",
    ),
    anchor: "called-it",
  },
  fingerprint: {
    title: msg("Fingerprint"),
    body: msg(
      "A SHA-256 hash: a short code worked out from data, which changes completely if the data changes at all. Omnivarus publishes one for every call to GitHub once a day, so a later edit would show. It proves calls weren't changed after publication, not that a call was a good prediction.",
    ),
    anchor: "calls-proof",
  },
  hitRate: {
    title: msg("Hit rate"),
    body: "The share of checked calls that came true: +10% stars within 7 days, or +25% within 30 days. The two are graded separately and always shown with how many calls were checked. It says “Warming up” until calls are old enough.",
    anchor: "called-it",
  },
  qday: {
    title: msg("Q-Day"),
    body: msg(
      "The day a quantum computer can break today's RSA and elliptic-curve encryption. Nobody knows when it comes; the clock shows published standards and deadlines, not a prediction.",
    ),
    anchor: "qday",
  },
  hndl: {
    title: msg("Harvest now, decrypt later"),
    body: msg(
      "Attackers can record encrypted traffic today and read it once Q-Day arrives. That is why data that must stay secret for years needs post-quantum protection now.",
    ),
    anchor: "qday",
  },
  pqReady: {
    title: msg("PQC-ready"),
    body: msg(
      "A library whose scan found post-quantum algorithms (ML-KEM or ML-DSA) in its code. It is name-based triage of public code, not an audit of how they are used.",
    ),
    anchor: "post-quantum",
  },
  evidence: {
    title: msg("Evidence level"),
    body: msg(
      "How far the proof goes for post-quantum support. Mentioned: the names appear in the repo's files. Implemented: it depends on a post-quantum library. Verified (independently tested) and Adopted (measured ecosystem use) stay empty until Omnivarus has a real source for them.",
    ),
    anchor: "evidence-levels",
  },
  curveWatch: {
    title: msg("256-bit curve: under watch"),
    body: msg(
      "Since December 2026 the NSA, Chrome and Germany's BSI have advised moving off 256-bit elliptic curves such as P-256, Ed25519 and X25519 as a precaution. Nothing public shows them broken. The label never changes a score.",
    ),
    anchor: "december-2026",
  },
  scorecard: {
    title: msg("OpenSSF Scorecard"),
    body: msg(
      "A free, automated grade from the Open Source Security Foundation for how a project protects its supply chain: CI workflows, pinned dependencies, signed releases, branch protection and more, each scored 0 to 10. Omnivarus shows it as read and never folds it into its own scores.",
    ),
    anchor: "supply-chain",
  },
  dependencySafety: {
    title: msg("Dependency safety"),
    body: msg(
      "Read live when a dossier opens: exact dependency versions from GitHub's dependency list are checked against the free OSV database for published advisories and known malicious packages, the root package.json and setup.py are read for code that runs at install time, and the direct npm and PyPI names there and in requirements.txt are compared with widely used ones to spot lookalikes. Counts only: affected packages are not named. Findings are things to look at, not confirmed problems. It never changes a score or a flag.",
    ),
    anchor: "dependency-safety",
  },
  infraSafety: {
    title: msg("Containers and infrastructure"),
    body: msg(
      "Read live when a dossier opens: Dockerfiles, Compose files, Kubernetes manifests and Terraform outside tests and examples are read as text for common risky patterns: base images not pinned, containers running as root, downloads piped into a shell, privileged containers, firewall rules open to the whole internet, public storage, encryption switched off and secrets typed into the files. Counts only: files and lines are not named. Findings are things to look at, not confirmed problems. It never changes a score or a flag.",
    ),
    anchor: "infra-safety",
  },
  cppSafety: {
    title: msg("C and C++ memory safety"),
    body: msg(
      "For repos with at least 3 C or C++ source files outside tests and examples. Read live when a dossier opens: up to 20 build files (CMake, Make, Meson, Bazel and others), up to 25 GitHub workflows and an even sample of up to 40 of the repo's own source files. It looks for sanitizers, fuzzing, static analysis, compiler hardening options and strict warnings, and counts calls to gets, strcpy, strcat and sprintf. Counts only: files and lines are not named. Missing evidence is not a vulnerability and a counted call is not a confirmed bug. It never changes a score or a flag.",
    ),
    anchor: "cpp-safety",
  },
  mobileSafety: {
    title: msg("Mobile app safety"),
    body: msg(
      "For repos with their own Android or iOS app. Read live when a dossier opens: Android manifests, network security configs and Gradle files, and iOS Info.plist and entitlements files, outside tests, examples and dependencies. It looks for plain http allowed, debug switches in release, backup settings, entry points other apps can open, release builds signed with the debug key and the Android target API level. Counts only: files and screens are not named. Missing evidence is not a vulnerability and a pattern is not a confirmed problem. It never changes a score or a flag.",
    ),
    anchor: "mobile-safety",
  },
  sectorCoverage: {
    title: msg("Coverage for this sector"),
    body: msg(
      "How deep Omnivarus's safety checks go for repos in this sector. Deeper checks: a panel is built for the sector's main risk. Standard checks: the checks every repo gets fit, and no panel is built for the sector's main risk yet. Basic checks: the sector's main risk isn't checked yet. Each sector lists what isn't checked. It describes Omnivarus, not the repo, and never changes a score or a flag.",
    ),
    anchor: "sector-coverage",
  },
  adaptivePanels: {
    title: msg("Built for this repo"),
    body: msg(
      "The People & risk tab puts the safety panels that match a repo first, from evidence in its own files and dependency list: Dockerfiles or Terraform turn on Containers and infrastructure, C or C++ sources turn on memory safety, an Android manifest or Info.plist turns on Mobile app safety, an agent framework or MCP SDK turns on AI and agent security, and sign-in or passkey libraries turn on Identity. Supply chain, build integrity and secrets are checked for every repo. Panels that don't apply are grouped and closed. Not found doesn't mean safe. It never changes a score or a flag.",
    ),
    anchor: "adaptive-panels",
  },
  buildIntegrity: {
    title: msg("CI/CD and build integrity"),
    body: msg(
      "Evidence from a repo's public GitHub Actions workflows: token permissions, actions pinned to a commit, safe handling of fork pull requests and untrusted text, signed releases or build provenance, and short-lived cloud identity (OIDC) instead of stored keys. Pattern to review is a known risky pattern, not a confirmed vulnerability. It never changes a score.",
    ),
    anchor: "build-integrity",
  },
  secretsHygiene: {
    title: msg("Secrets hygiene"),
    body: msg(
      "Thin public evidence of how a repo keeps secrets out of git: a secret scanner in CI or pre-commit, .env kept out by .gitignore, and whether files whose names often hold secrets are committed (names only, never opened, paths not shown). GitHub's own secret-scanning alerts are private, so this is not a leak check. It never changes a score.",
    ),
    anchor: "secrets-hygiene",
  },
  modelSafety: {
    title: msg("Model and data files"),
    body: msg(
      "For repos with model weights, data files, notebooks or ML code. Read live when a dossier opens from the repo's file list and up to 30 of its Python files, outside tests and dependencies. It counts pickle, joblib and PyTorch checkpoint files (loading one runs any code its author put in it), safer formats such as safetensors, ONNX and GGUF, notebooks, unpickling calls and trust_remote_code=True. Nothing is downloaded, loaded or run. Counts only: files are not named. A pattern is not a confirmed problem. It never changes a score or a flag.",
    ),
    anchor: "model-safety",
  },
  contractSafety: {
    title: msg("Smart contract project hygiene"),
    body: msg(
      "For repos with Solidity, Vyper, Move or Cairo contracts or a contract framework project. Not a contract audit: it never reads what the contracts do or says one is safe. From file names and up to 15 CI workflows it looks for contract tests, analyzers and fuzzers set up, audit report files (not verified) and wallet key files checked in. Counts only. It never changes a score or a flag.",
    ),
    anchor: "contract-safety",
  },
  agentSecurity: {
    title: msg("AI and agent security"),
    body: msg(
      "For repos that build AI agents or MCP servers: six safeguards (tool permissions, sandboxing, prompt-injection defence, audit trail, agent identity, human approval), each Mentioned when the README names it or Implemented when a known library is a dependency. Nothing is marked Verified, because Omnivarus does not test agents. It never changes a score.",
    ),
    anchor: "agent-security",
  },
  passkeys: {
    title: msg("Identity and passkeys"),
    body: msg(
      "Evidence that a repo supports passkeys, WebAuthn or hardware security keys. Mentioned: the README or topics name them. Implemented: a known passkey or WebAuthn library is a dependency. Verified and Adopted stay empty, because Omnivarus does not test sign-in or measure use. It never changes a score.",
    ),
    anchor: "identity-passkeys",
  },
  watchCount: {
    title: msg("Watched by"),
    body: msg(
      "How many signed-in members have this repo on their watchlist. Watchlists kept on a device while signed out are never counted, so the real audience is larger. Totals only: nobody can see who is watching. It never feeds Early Signal, Called it or a label.",
    ),
    anchor: "community",
  },
  risingBuilder: {
    title: msg("Rising builder"),
    body: msg(
      "A builder whose newest tracked repo gained stars over the last 7 days at least 2× faster than the middle of their older tracked repos. Only repos Omnivarus tracks count. Display only: it never feeds Early Signal, Calls or a label.",
    ),
    anchor: "builders",
  },
  sharedBuilders: {
    title: msg("Shared builders"),
    body: msg(
      "Two repos are linked when the same people committed to both in their recent history. It hints at related projects, not at ownership or endorsement.",
    ),
    anchor: "builders",
  },
  warming: {
    title: msg("Warming up"),
    body: msg(
      "Omnivarus measures with its own hourly readings. Until a repo or a window has enough of them, the number stays hidden instead of showing a guess or a fake zero.",
    ),
    anchor: "warming",
  },
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;

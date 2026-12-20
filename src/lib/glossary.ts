// One plain-language explanation per term, shown in info pop-ups across the app.
export const GLOSSARY = {
  momentum: {
    title: "Momentum",
    body: "One score for how fast a repo is gaining stars right now: 3 × the 1-hour change + 1.5 × the 24-hour change + 0.5 × the 7-day change. Recent movement counts most.",
    anchor: "momentum",
  },
  velocity: {
    title: "Velocity %",
    body: "Star growth over a window (1 hour, 24 hours, 7 days), as a percentage of the star count at the start of that window.",
    anchor: "velocity",
  },
  estimate: {
    title: "≈ Estimates",
    body: "A ≈ in front of a number means Omnivarus has not watched this repo long enough to measure that window, so it shows an estimate from the repo's lifetime star rate. It is replaced by the measured value automatically.",
    anchor: "velocity",
  },
  measured: {
    title: "Measured share",
    body: "The share of tracked repos whose 24-hour growth comes from two real readings a day apart, not from an estimate. It climbs as snapshots build up.",
    anchor: "snapshots",
  },
  signal: {
    title: "Signal label",
    body: "Breakout: measured growth alone reaches a momentum of 25. Climbing: momentum of 5 or more. Steady: below that. Cooling: the measured 24-hour change is negative.",
    anchor: "labels",
  },
  early: {
    title: "Early Signal",
    body: "A 0–100 score for how likely a repo is to break out next. It blends star acceleration, fork jumps, new contributors, commit heartbeat, notable stargazers and Hacker News mentions. It is a signal, not advice, and stays hidden until a repo has 7 days of readings.",
    anchor: "early-signal",
  },
  confidence: {
    title: "Confidence",
    body: "How much the Early Signal rests on. Half comes from how long Omnivarus has watched the repo (full at 14 days), half from how many of the six signals have evidence.",
    anchor: "early-signal",
  },
  trend: {
    title: "Trend line",
    body: "The repo's recent star counts, oldest on the left. It appears once there are at least two readings.",
    anchor: "snapshots",
  },
  builderRatio: {
    title: "Builder ratio",
    body: "Forks divided by stars. A higher share suggests people are building with the code, not only bookmarking it. A clue, not proof.",
    anchor: "builder-ratio",
  },
  streak: {
    title: "Trending streak",
    body: "How many days in a row the repo gained stars, counted only on days Omnivarus took a reading.",
    anchor: "dossier",
  },
  integrity: {
    title: "Star integrity",
    body: "Three independent checks that should agree when growth is real: stars went up in 24 hours, code was committed this week, and forks are at least 2% of stars.",
    anchor: "dossier",
  },
  anomaly: {
    title: "Anomaly radar",
    body: "Patterns worth a second look, such as fast star growth with no recent commits. They are prompts to review, not evidence of manipulation.",
    anchor: "dossier",
  },
  concentration: {
    title: "Maintainer concentration",
    body: "How much of the recent commit history comes from the top one or two authors. A very high share means the project leans on few people.",
    anchor: "dossier",
  },
  pqScore: {
    title: "Post-quantum readiness",
    body: "A 0–100 score. Points come off for RSA and elliptic-curve use that a future quantum computer could break, and go on for ML-KEM and ML-DSA support. With no post-quantum algorithm or library found, the score cannot go above 50 (Not ready); with post-quantum names in only one or two files, or fewer post-quantum files than classical ones, it cannot go above 79 (In transition). It is name-based triage, not an audit.",
    anchor: "post-quantum",
  },
  avgMomentum: {
    title: "Average momentum",
    body: "The mean momentum score of every tracked repo in this sector. It shows whether the whole sector is heating up, not just one repo.",
    anchor: "momentum",
  },
  needsReview: {
    title: "Needs review",
    body: "One wording check matched this repo's README, and nothing else did. Because the repo is established (an owner account and history over a year old, no installers), it stays listed and is only marked for a closer look. The guard reads wording, not code.",
    anchor: "malware-guard",
  },
  guard: {
    title: "Malware guard",
    body: "Automatic checks on wording, top-level file names of near-empty repos, star spikes on brand-new accounts and known-malicious dependencies. It does not read or run the source code. A flag is a warning, not proof.",
    anchor: "malware-guard",
  },
  call: {
    title: "Call",
    body: "A dated prediction Omnivarus makes when a repo's Early Signal reaches 70 with confidence of 60 or more. Every call is kept, hits and misses alike, and is never edited afterwards.",
    anchor: "called-it",
  },
  fingerprint: {
    title: "Fingerprint",
    body: "A SHA-256 hash: a short code worked out from data, which changes completely if the data changes at all. Omnivarus publishes one for every call to GitHub once a day, so a later edit would show. It proves calls weren't changed after publication, not that a call was a good prediction.",
    anchor: "calls-proof",
  },
  hitRate: {
    title: "Hit rate",
    body: 'The share of checked calls that came true: +10% stars within 7 days, or +25% within 30 days. The two are graded separately and always shown with how many calls were checked. It says "Warming up" until calls are old enough.',
    anchor: "called-it",
  },
  qday: {
    title: "Q-Day",
    body: "The day a quantum computer can break today's RSA and elliptic-curve encryption. Nobody knows when it comes; the clock shows published standards and deadlines, not a prediction.",
    anchor: "qday",
  },
  hndl: {
    title: "Harvest now, decrypt later",
    body: "Attackers can record encrypted traffic today and read it once Q-Day arrives. That is why data that must stay secret for years needs post-quantum protection now.",
    anchor: "qday",
  },
  pqReady: {
    title: "PQC-ready",
    body: "A library whose scan found post-quantum algorithms (ML-KEM or ML-DSA) in its code. It is name-based triage of public code, not an audit of how they are used.",
    anchor: "post-quantum",
  },
  evidence: {
    title: "Evidence level",
    body: "How far the proof goes for post-quantum support. Mentioned: the names appear in the repo's files. Implemented: it depends on a post-quantum library. Verified (independently tested) and Adopted (measured ecosystem use) stay empty until Omnivarus has a real source for them.",
    anchor: "evidence-levels",
  },
  curveWatch: {
    title: "256-bit curve: under watch",
    body: "Since December 2026 the NSA, Chrome and Germany's BSI have advised moving off 256-bit elliptic curves such as P-256, Ed25519 and X25519 as a precaution. Nothing public shows them broken. The label never changes a score.",
    anchor: "december-2026",
  },
  scorecard: {
    title: "OpenSSF Scorecard",
    body: "A free, automated grade from the Open Source Security Foundation for how a project protects its supply chain: CI workflows, pinned dependencies, signed releases, branch protection and more, each scored 0 to 10. Omnivarus shows it as read and never folds it into its own scores.",
    anchor: "supply-chain",
  },
  buildIntegrity: {
    title: "CI/CD and build integrity",
    body: "Evidence from a repo's public GitHub Actions workflows: token permissions, actions pinned to a commit, safe handling of fork pull requests and untrusted text, signed releases or build provenance, and short-lived cloud identity (OIDC) instead of stored keys. Pattern to review is a known risky pattern, not a confirmed vulnerability. It never changes a score.",
    anchor: "build-integrity",
  },
  secretsHygiene: {
    title: "Secrets hygiene",
    body: "Thin public evidence of how a repo keeps secrets out of git: a secret scanner in CI or pre-commit, .env kept out by .gitignore, and whether files whose names often hold secrets are committed (names only, never opened, paths not shown). GitHub's own secret-scanning alerts are private, so this is not a leak check. It never changes a score.",
    anchor: "secrets-hygiene",
  },
  agentSecurity: {
    title: "AI and agent security",
    body: "For repos that build AI agents or MCP servers: six safeguards (tool permissions, sandboxing, prompt-injection defence, audit trail, agent identity, human approval), each Mentioned when the README names it or Implemented when a known library is a dependency. Nothing is marked Verified, because Omnivarus does not test agents. It never changes a score.",
    anchor: "agent-security",
  },
  passkeys: {
    title: "Identity and passkeys",
    body: "Evidence that a repo supports passkeys, WebAuthn or hardware security keys. Mentioned: the README or topics name them. Implemented: a known passkey or WebAuthn library is a dependency. Verified and Adopted stay empty, because Omnivarus does not test sign-in or measure use. It never changes a score.",
    anchor: "identity-passkeys",
  },
  watchCount: {
    title: "Watched by",
    body: "How many signed-in members have this repo on their watchlist. Watchlists kept on a device while signed out are never counted, so the real audience is larger. Totals only: nobody can see who is watching. It never feeds Early Signal, Called it or a label.",
    anchor: "community",
  },
  risingBuilder: {
    title: "Rising builder",
    body: "A GitHub account whose tracked repos gained the most momentum recently. Only repos Omnivarus tracks count, so a builder's work elsewhere is not included.",
    anchor: "builders",
  },
  sharedBuilders: {
    title: "Shared builders",
    body: "Two repos are linked when the same people committed to both in their recent history. It hints at related projects, not at ownership or endorsement.",
    anchor: "builders",
  },
  warming: {
    title: "Warming up",
    body: "Omnivarus measures with its own hourly readings. Until a repo or a window has enough of them, the number stays hidden instead of showing a guess or a fake zero.",
    anchor: "warming",
  },
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;

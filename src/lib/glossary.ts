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
    body: "A ≈ in front of a number means FirstBlip has not watched this repo long enough to measure that window, so it shows an estimate from the repo's lifetime star rate. It is replaced by the measured value automatically.",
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
    body: "How much the Early Signal rests on. Half comes from how long FirstBlip has watched the repo (full at 14 days), half from how many of the six signals have evidence.",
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
    body: "How many days in a row the repo gained stars, counted only on days FirstBlip took a reading.",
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
    body: "A 0–100 score. Points come off for RSA and elliptic-curve use that a future quantum computer could break, and go on for ML-KEM and ML-DSA support. It is name-based triage, not an audit.",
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
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;

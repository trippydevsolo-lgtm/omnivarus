# Omnivarus

[![Omnivarus momentum](https://omnivarus.dev/api/public/badge/trippydevsolo-lgtm/omnivarus)](https://omnivarus.dev/repo/trippydevsolo-lgtm/omnivarus)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-3df58a?labelColor=000000)](LICENSE)
[![Live app](https://img.shields.io/badge/live-omnivarus.dev-3df58a?labelColor=000000)](https://omnivarus.dev)

<a href="https://omnivarus.dev/repo/trippydevsolo-lgtm/omnivarus">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="https://omnivarus.dev/api/public/card/trippydevsolo-lgtm/omnivarus?theme=light">
    <img alt="Omnivarus card for trippydevsolo-lgtm/omnivarus" src="https://omnivarus.dev/api/public/card/trippydevsolo-lgtm/omnivarus">
  </picture>
</a>

**The intelligence behind what's next.** Omnivarus (formerly FirstBlip) watches public GitHub repositories, takes its own star and fork readings every hour, and shows which projects are really picking up speed, with its limits stated next to every number.

**Live app:** https://omnivarus.dev

## What it does

- **Discovery radar and screener.** A catalogue of public repos across 25 sectors, plus a daily sweep for new repos already gaining stars. Filter and sort by sector, language, stars and growth.
- **Repo dossiers.** One page per repo: star history, velocity windows, maintainers and commit sample, license tier, setup readiness, anomaly indicators, alternatives and a README badge.
- **Early Signal and measured-only Breakout.** A 0–100 score for what may break out next, shown with its confidence. The Breakout label is given only from growth Omnivarus measured itself, never from estimates.
- **Called it receipts.** When a repo crosses the Early Signal threshold, Omnivarus logs a dated call and records what happened 7 and 30 days later. Misses stay on the page.
- **Builders.** Builder profiles, rising builders, builder moves, a graph of who builds with whom, and Followers trending (follows made on Omnivarus).
- **Malware guard.** Warns about repos that look like malware bait and keeps them out of rankings and calls.
- **Q-Day tools.** A post-quantum scanner, a Q-Day clock page in plain words, and a readiness leaderboard of widely used crypto, auth and infrastructure libraries.
- **Compare.** Up to four repos side by side with rule-based verdicts and a shareable image.
- **Watchlists and follows.** Saved on your device, synced to your account when you sign in.
- **Community.** A discussion on every repo, a room for every sector, and self-reported community signals.
- **Roadmap.** A public roadmap with community requests and upvotes.

## How the signals work

- GitHub reports only a repo's current star count, so Omnivarus stores its own readings and measures growth between them. A window with no reading yet is shown as an estimate (≈) or as "warming up", never as 0.
- Momentum weights short windows more: `3 × 1h + 1.5 × 24h + 0.5 × 7d` velocity.
- Early Signal blends star acceleration, fork jumps, new contributors, commit heartbeat, notable stargazers and Hacker News mentions. It stays "warming up" until a repo has 7 days of readings.
- The full method, formulas and thresholds are on the [Method page](https://omnivarus.dev/docs).

## Honest limits

- **Signals are not advice.** Not investment, hiring or technical advice.
- **The malware guard does not read or run source code.** It checks wording (description, topics, README), top-level file names on near-empty repos, star spikes on brand-new accounts, and dependencies on the OSV malicious-packages list. A flag is not proof of malware and no flag is not proof of safety.
- **Scans are not security audits.** The post-quantum scanner matches algorithm names in public code and dependency lists; it cannot judge how they are used.
- **Public repositories only.** Private repositories are never stored or shown.
- Stars can be bought or botted, and the catalogue is a broad sample, not all of GitHub.
- Omnivarus is independent and not affiliated with or endorsed by GitHub.

## Reporting security issues

Email **trippydevsolo@gmail.com**. Please do not open a public issue for anything that could put users at risk. See [SECURITY.md](SECURITY.md) for what to report and how findings are disclosed.

## Local development

You need [Bun](https://bun.sh).

```sh
git clone https://github.com/trippydevsolo-lgtm/omnivarus.git
cd omnivarus
bun install
bun run dev        # http://localhost:8080
```

Checks:

```sh
bun run typecheck
bun run lint
bun run test
```

The app is TanStack Start (React 19, Vite, Tailwind CSS v4) on Lovable Cloud. Pages read from the database; GitHub is only called by the background jobs and when a repo is opened for the first time. Running the jobs locally needs your own backend and GitHub credentials in the environment; without them the pages still build, but no data loads.

Project rules for contributors and coding agents are in `AGENTS.md`, `src/lib/AGENTS.md` and `src/components/AGENTS.md`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Contributions are accepted under the project license and the [Contributor License Agreement](CLA.md): you keep your copyright, and the project owner may relicense contributions as part of Omnivarus.

## Thanks

People who helped make Omnivarus better:

- **[@arjunbattula17](https://github.com/arjunbattula17)**: our first outside contributor. Reviewed the translations and caught overwritten words (#52) and a plural bug in Portuguese and German counts (#64). Fixed in #64 and #65.
- **Jon (@guyjonos on Discord)**: gave the first live review, which led to clearer navigation, a plainer explanation of what the site does, and the Calls hit rate on the home page.
- **The Discord community** at that review, for the early feedback.

Helped and not listed? Open an issue or a PR and we'll add you.

## License

Omnivarus
Copyright (C) 2026 Trippy / trippydevsolo-lgtm

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License, version 3 only, as published by the Free Software Foundation (AGPL-3.0-only). The full license text is in [LICENSE](LICENSE).

If you run a modified version of Omnivarus as a network service, the AGPL requires you to offer its source code to your users.

Built with [Lovable](https://lovable.dev).

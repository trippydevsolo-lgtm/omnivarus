# FirstBlip

**Open-source signal, measured.** FirstBlip watches public GitHub repositories, takes its own star and fork readings every hour, and shows which projects are really picking up speed, with its limits stated next to every number.

**Live app:** https://repo-radar-discovery.lovable.app

## What it does

- **Discovery radar and screener.** A catalogue of public repos across 23 sectors, plus a daily sweep for new repos already gaining stars. Filter and sort by sector, language, stars and growth.
- **Repo dossiers.** One page per repo: star history, velocity windows, maintainers and commit sample, license tier, setup readiness, anomaly indicators, alternatives and a README badge.
- **Early Signal and measured-only Breakout.** A 0–100 score for what may break out next, shown with its confidence. The Breakout label is given only from growth FirstBlip measured itself, never from estimates.
- **Called it receipts.** When a repo crosses the Early Signal threshold, FirstBlip logs a dated call and records what happened 7 and 30 days later. Misses stay on the page.
- **Builders.** Builder profiles, rising builders, builder moves, a graph of who builds with whom, and Followers trending (follows made on FirstBlip).
- **Malware guard.** Warns about repos that look like malware bait and keeps them out of rankings and calls.
- **Q-Day tools.** A post-quantum scanner, a Q-Day clock page in plain words, and a readiness leaderboard of widely used crypto, auth and infrastructure libraries.
- **Compare.** Up to four repos side by side with rule-based verdicts and a shareable image.
- **Watchlists and follows.** Saved on your device, synced to your account when you sign in.
- **Community.** A discussion on every repo, a room for every sector, and self-reported community signals.
- **Roadmap.** A public roadmap with community requests and upvotes.

## How the signals work

- GitHub reports only a repo's current star count, so FirstBlip stores its own readings and measures growth between them. A window with no reading yet is shown as an estimate (≈) or as "warming up", never as 0.
- Momentum weights short windows more: `3 × 1h + 1.5 × 24h + 0.5 × 7d` velocity.
- Early Signal blends star acceleration, fork jumps, new contributors, commit heartbeat, notable stargazers and Hacker News mentions. It stays "warming up" until a repo has 7 days of readings.
- The full method, formulas and thresholds are on the [Method page](https://repo-radar-discovery.lovable.app/docs).

## Honest limits

- **Signals are not advice.** Not investment, hiring or technical advice.
- **The malware guard does not read or run source code.** It checks wording (description, topics, README), top-level file names on near-empty repos, star spikes on brand-new accounts, and dependencies on the OSV malicious-packages list. A flag is not proof of malware and no flag is not proof of safety.
- **Scans are not security audits.** The post-quantum scanner matches algorithm names in public code and dependency lists; it cannot judge how they are used.
- **Public repositories only.** Private repositories are never stored or shown.
- Stars can be bought or botted, and the catalogue is a broad sample, not all of GitHub.
- FirstBlip is independent and not affiliated with or endorsed by GitHub.

## Reporting security issues

Email **trippydevsolo@gmail.com**. Please do not open a public issue for anything that could put users at risk. See [SECURITY.md](SECURITY.md) for what to report and how findings are disclosed.

## Local development

You need [Bun](https://bun.sh).

```sh
git clone <this-repository-url>
cd <repository-name>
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

See [CONTRIBUTING.md](CONTRIBUTING.md). Contributions are accepted under the project license, and contributors agree that the project owner may relicense their contributions.

## License

[GNU Affero General Public License v3.0 only](LICENSE) (AGPL-3.0-only). Copyright © 2026 Trippy / trippydevsolo-lgtm.

Built with [Lovable](https://lovable.dev).

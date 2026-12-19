# Contributing to Omnivarus

Thanks for helping. This page covers what you need before your first pull request.

## 1. Agree to the CLA

Omnivarus is licensed under the GNU Affero General Public License v3.0 only (see `LICENSE`). Every contribution also needs the **[Contributor License Agreement](CLA.md)**. In short: you keep the copyright in your work, and you give the project owner (Trippy / trippydevsolo-lgtm) a licence to use it, including the right to relicense it as part of Omnivarus under other terms in the future.

To agree, tick the CLA box in the pull request template, or comment on your first pull request: _"I have read the Omnivarus CLA (version 1.0) and I agree to it."_ Pull requests without it can't be merged. Contributing for an employer or other organisation? See section 6 of the CLA.

## 2. Set up

You need [Bun](https://bun.sh).

```sh
git clone https://github.com/trippydevsolo-lgtm/omnivarus.git
cd omnivarus
bun install
bun run dev        # http://localhost:8080
```

Pages build without backend credentials, but no data loads. Running the background jobs needs your own backend and GitHub credentials in the environment. Never commit `.env` or any key.

## 3. Before you open a pull request

```sh
bun run typecheck
bun run lint
bun run test
```

All three must pass. CI runs them again on every pull request.

## 4. House rules

1. **Rules live in tested files.** Scoring, labels, the malware guard, the Q-Day score and the roadmap check are pure functions in `src/lib` with tests in `src/test`. Change the rule and its test together.
2. **Measured, not guessed.** Never show an estimate as a measurement. A window with no reading is "warming up" or marked ≈, never 0. Breakout needs measured growth.
3. **Docs move with the code.** If you change what a feature does or does not do, update the Method page (`src/routes/docs.tsx`), the FAQ (`src/lib/help.ts`) and the glossary where it applies, and add an entry to `src/lib/changelog.ts`. Never describe a check as deeper or more certain than the code makes it. A limited feature needs a nearby "How this works" link to its Docs section.
4. **Say what docs changed.** End your pull request description with "Docs updated" and the list, or "No docs affected" and why.
5. **No database changes in pull requests.** Tables, policies and functions are changed by the maintainer only.
6. **Keep stored identifiers.** The `firstblip:*` storage and event keys, the `firstblip-watchlist` export ID and `_firstblip_follow_totals` stay as they are, so existing watchlists and follows keep working.
7. **Be kind.** The [Code of Conduct](CODE_OF_CONDUCT.md) applies everywhere in the project.

More detail for contributors and coding agents is in `AGENTS.md`, `src/lib/AGENTS.md` and `src/components/AGENTS.md`.

## 5. Security problems

Report them privately to the address in [SECURITY.md](SECURITY.md), not in a public issue.

# Contributing to Omnivarus

Thanks for helping. A few short rules:

1. **License.** Omnivarus is licensed under the GNU Affero General Public License v3.0 only (see `LICENSE`). By sending a contribution (a pull request, patch or suggestion with code) you agree that it is licensed under the same terms, **and that the project owner (Trippy / trippydevsolo-lgtm) may relicense your contribution** as part of the project under other terms in the future.
2. **Checks.** Before opening a pull request, run `bun run typecheck`, `bun run lint` and `bun run test`.
3. **Rules live in tested files.** Scoring, labels, the malware guard and the roadmap check are pure functions in `src/lib` with tests in `src/test`. Change the rule and its test together.
4. **Database changes are not made through pull requests.** Tables, policies and functions are changed by the maintainer only.
5. **Docs move with the code.** If you change what a feature does or does not do, update the Method page (`src/routes/docs.tsx`) in the same change. Never describe a check as deeper or more certain than the code makes it.
6. **Security problems** go to the address in `SECURITY.md`, not to a public issue.

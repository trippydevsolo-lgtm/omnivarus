# Security policy

## Reporting a problem

Email **trippydevsolo@gmail.com** with what you found, where, and how to reproduce it.
Please do not open a public issue or post in the community rooms for anything that could put users at risk.

You will get a reply as soon as the maintainer can read it. FirstBlip is run by one person, so there is no guaranteed response time.

## What to report

- A way to read or change another person's data (watchlist, follows, posts, votes, reports, requests).
- A way to reach admin tools without being an admin.
- A way to make FirstBlip show or store a private repository, a secret, or security details it should not show.
- A way to post, vote or file a call as someone else.
- A malware-guard gap: a repo that hands out malware and is not flagged, or a legitimate repo that is wrongly flagged.

## How FirstBlip discloses findings

These rules apply to what FirstBlip finds about other repositories, and to how reports about FirstBlip itself are handled.

- **Public pages show a grade or a category only**, for example "Q-Day readiness 45" or "2 known-vulnerable dependencies". They never show file paths, exploit details, advisory text, affected package names or secrets, and FirstBlip does not store them.
- **Details go to verified owners only.** Full findings for a repository will be visible only to its verified owner once owner verification exists. Until then they are not shown to anyone.
- **Secrets are never shown to anyone.**
- **Serious findings stay private for 90 days** from the day the owner is told, or until a fix is released, whichever comes first. After that a short, category-level note may be published.
- **Malware flags stay public**, because they protect people who are about to download something. A flag is a warning, not proof.

## Scope and limits

FirstBlip's scans and the malware guard are first-pass readings, not security audits. The malware guard reads wording, top-level file names, activity patterns and known-malicious dependencies; it does not read or run source code.

## Good faith

Please do not access other people's data, degrade the service, or run automated scans that flood the site while testing. Reports made in good faith are welcome and will be credited if you want.

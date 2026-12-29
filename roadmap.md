# Roadmap

- [x] New original name (Omnivarus)
- [x] Live repo catalogue with stored snapshots, using the owner's GitHub connection
- [x] Home with radar, screener, repo page, compare, watchlist (device + account), methodology, README badge
- [x] Hero shows a real example breakout repo; no loading/error first impression
- [x] Trending authors page
- [x] Deeper sector breakdown pages
- Tip jar: skipped at the owner's request (wallets lost)
- [x] Security sectors added (Supply Chain, AppSec & Scanners, Identity & Crypto; Cloud/DevOps widened)
- [x] Discussions on each repo page and a room for each sector, plus community signals
- [x] Post-quantum scanner
- [x] Repo dossier rebuilt from the original's data points (owner pasted the old dossier)

## Polish pass (14 Dec)

- [x] Shared tiles, badges, tables, empty/loading states
- [x] Landing: promise + search + featured blip in hero, long visual page, restrained colour, warming-up states
- [x] Phone bottom tab bar, cards instead of tables, swipeable dossier sections; tablet two columns + filter drawer
- [x] Dossier: sticky section menu, breadcrumbs, 7D/30D/90D chart switch, anomaly radar, flat badge, Gitpod link
- [x] Sparklines on repo rows, glow on hot repos, brighter nav, darker hero overlay
- [x] Screenshot every page at phone, tablet, desktop and fix overflow
- [x] Owner tried signed in: posting, deleting and following work

## Polish round 2 (14 Dec)

- [x] True black background and the old site's neon green
- [x] Radar blips open a pop-up summary with Open full dossier, Compare, Scan, Watch and Previous/Next
- [x] Info pop-ups for terms (momentum, estimates, signal labels, streak, integrity, anomaly radar, PQ score)
- [x] Accessibility audit on every page at desktop and phone; fixes applied (only overlapping radar dots remain small targets)
- [x] "Is Omnivarus itself post-quantum safe?" answer on the Method page
- [x] Back-to-top button, visible keyboard focus ring, reduced-motion support

## Phase 1: predict breakouts (14 Dec)

- [x] Look fixes: radar in the hero, quieter hero art, no empty trend lines
- [x] Early Signal score with direction and confidence, warming up until 7 days of readings
- [x] "Called it" track record page with 7- and 30-day outcomes
- [x] Daily discovery sweep of new repos + Hacker News mentions; hourly readings for every tracked repo
- [x] "Why it's rising" on each dossier (written by rules from the readings and README, not by an AI model)
- [ ] Confirm the two hourly schedules ran on their own (first runs due at :05 and :25 past the hour)
- [ ] First scores and calls cannot appear before 21 Dec 2026 (7 days of readings)
- [ ] Owner to confirm the made-up thresholds: call at score 70 / confidence 60; hit = +10% in 7 days or +25% in 30; notable = 1,000 followers

## Round 4 (14 Dec)

- [x] Hourly readings split into 8 quick scheduled slices; sweep is fallback only
- [x] Compare: up to four repos, suggestions, reorder/remove, share link and image, verdicts, overlaid chart, dossier rows
- [ ] Star-history backfill: blocked. GitHub's dated stargazer list answers 404 through the linked GitHub connection (REST and GraphQL), 401 without an account. Waiting on readings (first scores 21 Dec) unless the owner supplies a GitHub token that can read stargazers. Fork dates are readable but not backfilled (would not unlock the score alone).
- [ ] Scheduled jobs not seen firing on their own (12:02 and 12:05 slices did not run, no server log lines); recheck after publishing

## Phase 2 (14 Dec)

- [x] Security: discussions table no longer readable by everyone; public room feed without account ids
- [x] Builder graph: profiles (hit rate, tracked stars, sectors, recent launches), rising builders, builder moves feeding Early Signal, interactive graph, follow builders (device + account)
- [ ] Builder graph data fills as the hourly job reads commits (16 repos an hour) — needs the update published
- [x] Q-Day readiness: leaderboard of hand-picked crypto/auth/infra libraries scanned one every 10 minutes (weekly re-read), language and category averages, Q-Day clock explainer; every score labelled a first-pass reading
- [ ] Owner to confirm the hand-picked library list; averages are by language and category, not by the 23 radar sectors

## Round 6 (14 Dec)

- Owner tested: posting, deleting and following work. Signed-out follows stay device-saved and move to the account on sign-in.
- [x] Followers trending page (builders by follower growth)
- [x] Landing and docs cover everything added (Early Signal, Called it, Compare, Builders, community, scanner, Q-Day)
- [x] Legal pages: Terms, Privacy, Cookies, Disclaimer (signals are not advice, scans are not audits, not affiliated with GitHub), linked in the footer
- [x] User profile page, ready for GitHub sign-in owner verification later (not now)
- [ ] Legal pages: operator name and governing law not stated; wording not reviewed by a lawyer (contact email added)
- [ ] Followers trending shows growth only after builders are read on a second day

## Round 8: landing review polish (15 Dec 2026)

- Done: one live indicator, one-line slogan, stats above Loudest blip, quieter radar with List view and hotspot chooser, quiet trend line beside momentum, sectors trimmed to the busiest 8, phone trimming, "What is Omnivarus" section near the top.

## Round 9: guard and disclosure (16 Dec 2026)

- [x] Phone dossier no longer scrolls sideways (swipe rows now contain their hidden labels)
- [x] Called it hit rate strip on the home page ("First call possible 21 Dec" until calls exist)
- [x] Disclosure rule written into the Method page and followed in code: scans store and show counts and grades only
- [x] Malware guard: wording, file, activity and OSV malicious-package checks; flagged repos hidden from home, radar, sector tops, Called it, Early Signal; dossier banner; Report button; "Hide flagged repos" in the screener
- [x] Dependency safety panel (23 Dec): OSV advisories and malicious packages for exact versions (first 1,000), install-time scripts in root package.json/setup.py, lookalike npm/PyPI names; counts only, read live, never scored
- [x] Containers and infrastructure panel (23 Dec): Dockerfile base pins, non-root user, risky build steps; Compose/Kubernetes privileges; Terraform open ingress, public storage/DBs, encryption off; secrets in infra files; counts only, read live, never scored
- [x] C and C++ memory safety panel (23 Dec): sanitizers, fuzzing, static analysis, compiler hardening, strict warnings, gets/strcpy/strcat/sprintf density in a 40-file sample; only for repos with 3+ C/C++ sources; counts only, read live, never scored
- [x] Adaptive dossier, step 1 (23 Dec): People & risk shows the panels that match the repo first, with a Built for this repo evidence block (library families and file counts); non-applicable panels grouped and closed; crypto libraries link to Q-Day; display only, never stored or scored. Step 2 (dated detections, change alerts) needs saved history and is not approved
- [x] Coverage label per sector (23 Dec): Deeper, Standard or Basic checks for each of the 23 sectors on the People & risk tab, with what goes deeper and what isn't checked (10 deeper, 10 standard, 3 basic: Web3, LLMs, Data & Analytics). Display only, describes Omnivarus's checks not the repo
- [ ] Closing basic-coverage gaps: pickled model and notebook checks (LLMs, Data & Analytics); Web3 stays at no smart-contract audits
- [x] Get your badge page (/badge) and a Featured badge (23 Dec): called #n for repos with a Call (hit or miss), breakout while measured growth alone reaches Breakout, tracked otherwise. Earned from stored readings only, never granted; community boosts never count
- [x] Two new sectors (23 Dec): Coding Agents (claude-code, codex, cursor; only from AI & Agents, DevTools, language buckets or no sector) and Observability (monitoring, observability, tracing; split from DevOps). Existing repos moved once by the same rule. 25 sectors now; next batches only where 30+ tracked repos fit
- [x] Formal Methods sector (28 Dec, code only): Lean, Coq, Isabelle, Agda, Dafny and TLA+ repos, proof assistants and model checkers. Sweeps language:Lean and topic:lean4. Basic checks: proofs themselves aren't checked. 26 sectors now (ceiling 40)
- [x] Desktop Apps sector (28 Dec, code only): apps you install on a Mac, Windows or Linux computer. Sweeps topic:macos-app and topic:desktop-app; Swift, Objective-C or Kotlin repos tagged as Mac apps land here instead of Mobile. Basic checks: the downloaded app isn't checked. Repos already in another sector stay. 27 sectors now (ceiling 40)
- [x] Networking & VPN sector (29 Dec): VPNs, tunnels, proxies, DNS resolvers and network monitors. Sweeps topic:vpn and topic:wireguard; a few tool-specific tags (tailscale, ipsec, socks5, v2ray and the like) place new repos here. Basic checks: what the tool does with traffic isn't checked. 26 reviewed repos moved in by one guarded change; repos that only mention networking stay. 28 sectors now (ceiling 43, raised from 40 on 29 Dec; not raised again without agreement)
- [x] Weekly movers page (/movers, 23 Dec): most real stars gained in 7 days from our own readings, measured weeks only, sector filter, Called #n tags. Dossier star charts mark Calls, the +10% bar and the 7-day result
- [x] Mobile app safety panel (23 Dec): plain http, debug switches in release, backup, exported components without a permission, debug-signed release, Android target API vs Play's 36; Android and iOS config files only; counts only, read live, never scored
- [ ] Credits ran out before the final check: the last typecheck entry and the three-size browser run after the screener checkbox was moved were not re-read; the warning banner has not been seen on a real flagged repo (none of the 1,975 tracked repos trips a wording check)
- [ ] Not excluded yet: flagged repos in builder pages, sector counts and compare suggestions; reports have no review screen (they sit in the backend)
- [ ] Owner to confirm the made-up guard numbers: 50 stars a day, account under 30 days, 3 or fewer commits, near-empty = 8 top-level entries or fewer

## Round 10: roadmap page (17 Dec 2026)

- [x] Public Roadmap page (main phases with statuses, future ideas, community requests), linked in nav, footer and search
- [x] Community requests: automatic rule-based check, upvotes, admin review and decision log (admin-only by access rules)
- [x] Landing label counts cover every tracked repo and refresh each minute

## 19 Dec build

- [x] A. Screener: "Watched by N", top-signal chips, Vote menu, Most watched sort, desktop Sort menu
- [x] B. Phone speed pass on the home page (changes made; phone Lighthouse on the published site can only be re-measured after the next publish)
- [x] C. Formatting cleanup: lint reports 0 errors (generated database types file is excluded from lint)
- [x] D. Identity and passkeys dossier panel
- [x] E. Landing: header made the page scroll sideways in windows narrower than about 383px; fixed and checked from 280px to 1920px
- [ ] Voting from the Screener menu while signed in was not exercised in a browser (signed-out state was)
- [ ] At 240px wide one small number still pokes 6px past the edge on the landing page

## Search setup (19 Dec)

- [x] SEO fixes: fuller Screener and Compare headings, repository analytics explainer page, sitemap on the public address
- [x] Google Search Console: published site verified and sitemap submitted

## LCP pass (19 Dec)

- [x] Measure real visitors' p75 and identify the opening image and initial-data dependency chain
- [x] Preload the opening image; combine home trend-line reads; cache completed results only
- [x] Build/typecheck passed; 266 tests passed; lint 0 errors (14 existing warnings); full landing and Screener fit at 390/820/1280/1920 with reduced-motion checked
- [x] Cold throttled phone comparison showed no reliable LCP improvement in the development server; removed the extra font preload that slowed the trial
- [ ] Confirm the new real-visitor LCP after an owner-approved publish (not published in this pass)

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- GitHub data: all GitHub calls go through `gh()` in `src/lib/radar.server.ts`, which uses the linked GitHub connection via the connector gateway. Why: one place for auth, limits and error logging.
- Catalogue freshness: pages read only the database; the hourly `/api/public/jobs/tick` schedule and `sweepRadar` (lease-guarded) are the only things that pull from GitHub in bulk. Browsers call `sweepRadar` only while seeding or when data is over 75 minutes old (missed schedule). Polling is a 2 to 5 minute fallback; live pings drive refreshes. Why: page loads must never depend on GitHub being up, and each browser poll is a billed worker request.
- Signals (velocity, momentum) are computed in SQL inside `ingest_repos`; `src/lib/signals.ts` holds the display rules and mirrors the momentum formula for tests. Why: the database owns snapshot maths.
- Route files use flat dot names (`repo.$owner.$name.tsx`). Why: one convention per project.
- Loaders return `ensureQueryData(...)` and components pass it as `initialData` to `useSuspenseQuery`. Why: the router has no query dehydration, so this avoids a refetch during hydration.
- Dark-only theme; colours come from tokens in `src/styles.css` (`signal`, `hot`, `ice`, `warn`, `surface`); sector colours via the `hue-bg` / `hue-text` utilities and `--hue`.
- Auth: one `onAuthStateChange` listener in `__root.tsx` feeds `src/lib/session.ts`; components read `useSessionUser()`. All pages stay public; sign-in (`/auth`, Google + GitHub via WorkOS OIDC `custom:app-oidc`; Lovable sign-in removed 20 Dec 2026, never used) only adds watchlist sync. Why: browsing must never require an account.
- Watchlist goes through `useWatchlist()` only (device storage signed out, `watchlist_items` signed in, device list uploaded on sign-in).
- Community (messages, votes) is read and written from the browser client under RLS; the database stamps the author and enforces vote and post caps. The post author comes only from `auth.identities` (provider-owned, not user-editable `user_metadata`), then `member_names` (GitHub names, see `src/lib/AGENTS.md`), never from the email; no name gives `Member <4 hex>`; pictures only from Google/GitHub image hosts; 5 posts a minute and 30 a day (migration 0023). Rooms are `repo:<owner/name lowercase>` and `sector:<name>`. Why: no server function can be tricked into posting as someone else.
- A value that is not measured yet renders as the "Warming up" state (`Tile pending`, `StateBox kind="warming"`), never as 0 or 0%. Why: building stats must not read as bad results.
- Colour: true black background with neutral near-black panels, neon-green `signal` (hue 152) everywhere, `hot` only for breakouts and the Q-day accent, `warn` only for review flags, `destructive` red only for a Miss; sector hues stay in the 95–220 band from `sectorHue`. Why: the owner wants a restrained palette.
- Signal labels come only from `classifySignal` in `src/lib/signals.ts`; Breakout uses `measuredMomentum` (measured windows only), and `sector_breakdown` in SQL mirrors it. Why: the owner wants Breakout to mean recorded growth, and counts must match the badges.
- Pages show an Early Signal only through `earlyView` (`EarlyChip`, `EarlyPanel`); it stays "warming up" below `WARMUP_DAYS` of readings. Why: the owner's honesty rule.
- Malware guard, README wording: `guardFlags()` plus `isEstablished()` in `src/lib/guard.ts` downgrade README-only matches to `"review"` on established repos, so the dossier says "Needs review" instead of flagging it. Why: one weak wording signal is not enough for a malware flag.
- Malware guard, fresh-account lure: `lureFlag()` in `src/lib/guard.ts` hides repos with a new owner and repo (<30 days), a star spike, 15 or fewer commits and a homepage on the owner's own `github.io`. The hourly `guardSweep()` runs it from stored `details`, and `saveFlags()` never clears a stored `activity-lure` flag. Why: fake free-download repos for paid software (14 found on 20 Dec 2026) dodged the wording, root-file and 3-commit spike checks, and would reappear once 30 days old if the flag could lapse.
- Malware guard, key tools: `textHits()` strips `KEY_TOOLS` (`ssh-keygen`, `openssl genrsa`, `gpg --gen-key`) from text before the wording checks. Why: real key-generation commands must not trigger the cracked-software keygen rule.
- Private repos: `isPublicRepo()` in `src/lib/visibility.ts` rejects private repos in `runSweep()` and `loadRepo()`, and `removeRepos()` removes any that were stored before. Why: private repos are never stored or shown in Omnivarus.
- More rules sit beside the code: `src/components/AGENTS.md` (shared UI) and `src/lib/AGENTS.md` (data, scoring and jobs).

## Shared controls

Buttons, small links and status labels use the shared classes in `src/styles.css`: `btn-solid` (main action), `btn-line` (signal outline), `btn-ghost` (quiet), `btn-danger` (sign out, remove; a neutral outline, never red or hot), `is-on` (selected tab, toggle or filter chip: signal underline, never a solid green fill), `chip` / `chip-signal` (small links) and `tag` (status labels). Use these instead of new one-off class lists. Cards and list rows that stand alone use `panel` (filled, notched top-right corner, no outline; add `row-tap` for a hover edge and `panel-hit` for a graded hit) and `notch` for the corner alone; tags carry a dark tint of their own colour. Why: the owner picked the filled, notched card style on 28 Dec 2026 to balance the neon (one solid green action per screen). The site header in `src/components/site-chrome.tsx` keeps its own compact sizes so `--header-h` stays right.
- Changelog: a shipped feature adds an entry to `PRODUCT_CHANGES`, and a changed rule, threshold, filter or data source adds one to `METHOD_CHANGES`, in `src/lib/changelog.ts`, in the same change. Why: the owner wants rule changes dated in public.

- Starless estimates (18 Dec 2026): a repo with 0 stars and no measured window has no growth evidence. `withoutStarlessEstimates` (src/lib/signals.ts) zeroes its v1h/v24h/v7d/momentum in `withSparks` and `loadRepo`; `classifySignal` returns STEADY; `Velocity` shows "warming"; the badge says "warming up". The database `ingest_repos` fallback (100·window/age_h) still stores the estimate and orders by it; fixing it there (multiply the fallback by sign(stars)) is a database change for a Lovable build.

- Device-only features (18 Dec 2026): Recently viewed (`src/hooks/use-recent.ts`, key `firstblip:recent`, 10 max), the compare tray (`src/hooks/use-compare-tray.ts`, key `firstblip:compare-tray`, 4 max, `CompareTray` mounted in `__root.tsx`, hidden on /compare) and watchlist "since your last visit" (`src/lib/watchlist-diff.ts`, key `firstblip:watchlist-seen`). They never touch the database. Any new browser-storage key must also be listed on the Cookies page. Why: the owner promises these stay on the device.
- Info pop-ups: every new term goes in `GLOSSARY` (`src/lib/glossary.ts`) with a Docs anchor and is shown with `InfoTip` or the `info` prop on `Tile`/`Panel`. Data tables carry an sr-only `<caption>`.

- Licenses: hourly readings (`ingest_counts`) refresh counts only, so `loadRepo` rechecks `repos.license` against `/repos/{full_name}` on dossier open: daily, or hourly while it is null or `NOASSERTION` (`details.licenseCheckedAt`). Show `licenseLabel()` wording, never the raw `NOASSERTION`. Why: the owner's repo kept showing NOASSERTION after its LICENSE was fixed.

- Rename (19 Dec 2026): FirstBlip is now Omnivarus, tagline "The intelligence behind what's next". Every visible name says Omnivarus; Docs keeps a "Formerly FirstBlip" section (#name) and the footer a one-line note. Internal ids stay `firstblip`: browser-storage keys and events (`firstblip:*`), the watchlist export format id `firstblip-watchlist`, and the database function `_firstblip_follow_totals`. Never rename them: users would lose device data and old export files would stop importing. The lovable.app address stays repo-radar-discovery until a custom domain is connected (changing it breaks old links with no redirect). Why: the owner chose the new name on 19 Dec 2026 and asked to keep shared links working.

- Domain (19 Dec 2026): the public address is https://omnivarus.dev (`SITE_ORIGIN` in src/lib/feeds.ts). Canonical and og:url are set once in __root.tsx from the path; don't add per-route canonical links. Share, badge, sitemap and feed links use SITE_ORIGIN, never window.location.origin. Sign-in redirects still use window.location.origin on purpose.

## Error tracking (Sentry)

- `src/lib/sentry.ts` is a hand-written envelope sender, not the Sentry SDK: zero page weight until an error. Sentry org/project `omnivarus`, uptime monitor on https://omnivarus.dev/ every 5 min.
- Sends only error type, scrubbed message, stack frames, path (no query) and runtime tag, with `infer_ip: "never"`. Never add user ids, emails, cookies, headers, bodies, replays or breadcrumbs; the Privacy policy and Docs #error-tracking promise this. Production hosts only, 10/min cap, deduped.
- Hooks: window error/unhandledrejection (root), error boundary (`reportLovableError`), `src/server.ts` and `src/start.ts` catch paths; `server.ts` flushes via `ctx.waitUntil`.
- One cron monitor only (Sentry free quota): slug `hourly-jobs`, check-ins from the guard readings tick (`20 * * * *`) through `src/lib/sentry-cron.ts`. The job runs first; then one `ok`/`error` check-in with duration and upsert config. Check-in margin 5 minutes, max runtime 1 minute, failure issue threshold 2, recovery threshold 1. A check-in failure never breaks the tick.


## Discord alerts
- `src/lib/discord-alerts.ts` (pure rules + wording) and `discord-alerts.server.ts` (posting). Runs from `runJob("signals")` only after `recompute()` actually ran (50-min lease), so at most hourly.
- Two channels: Calls + grades use `DISCORD_CALLS_WEBHOOK_URL`, Breakouts use `DISCORD_BREAKOUTS_WEBHOOK_URL`; the older `DISCORD_ALERTS_WEBHOOK_URL` covers whichever is unset (same URL = one combined list, Calls first). Secrets only; never in code, logs or chat. No secret = silent skip. Any failure returns, never throws into the job.
- State lives in `site_settings` key `discord_alerts` (cursor + breakouts last seen; public repo names only). First run seeds state and posts nothing. State is saved before posting so nothing posts twice.
- Max 5 posts per run per channel + one summary line, `allowed_mentions: { parse: [] }`, no flagged or adult repos, Breakout via `classifySignal` (measured growth only). Docs `#discord-alerts`, FAQ and Privacy promise all of this.
## Languages (i18n)

- The site ships 12 languages (`src/i18n/locales.ts`). English in the code is the source; `src/i18n/locales/<code>.json` holds machine translations, loaded lazily per language. The choice is the `omv_lang` cookie, read on the server so pages render in that language (HTML responses send `Vary: Cookie`). Arabic sets `dir="rtl"`.
- Write visible text as `tr("Plain English")` with `const tr = useT()` in the component; the English is the key. Use `{placeholders}` for values: `tr("page {page} of {pages}", { page, pages })`, never split a sentence around a value. Text in lists or constants outside a component is wrapped in `msg("…")` and translated where it renders with `tr(text)`. A few chrome strings use keys from `src/i18n/en.ts`.
- Never translate repo names, code, commands, file names, user posts or GitHub descriptions (those keep the Translate button).
- After changing English text, translate it for free: `DUMP=1 node scripts/translate.mjs > /tmp/en.json && .venv-tr/bin/python scripts/translate_offline.py /tmp/en.json` (setup line at the top of that file). Open-source models (Argos Translate, OPUS-MT for Afrikaans) run locally: no AI usage, no credits. It sends only new or changed text, appends it, never removes or reorders existing text, and rejects any translation that loses a placeholder, tag or protected name (English then shows). Never run `scripts/translate.mjs` without DUMP/COUNT: it bills workspace AI usage, and the owner does not allow AI usage.
- A sentence with a link or emphasis inside uses `<Rich text={msg("… <0>words</0> …")} parts={[<a … />]} />`; values go in `vars` (filled after translation). Never split a sentence into several `tr` calls around an element.
- All of the site's own text is translated, Docs, FAQ, glossary, Roadmap and changelog included. Names in KEEP in `scripts/translate_offline.py` stay in English. The English Terms and Privacy policy stay authoritative.

## Badges, embeds and the public API
- Badges (`/api/public/badge`), repo cards (`/api/public/card`), widgets (`/api/public/embed`) and API v1 (`/api/public/v1/...`) read stored rows only: never call GitHub from them. Shapes live in `src/lib/embed.ts` and `src/lib/public-api.ts` (pure, tested in `src/test/embed.test.ts`).
- Same rules as the site: no momentum number without growth evidence, estimates marked `measured: false`, Early Signal hidden for 7 days, malware-flagged repos name-only (badges/cards) or 404 (API). The signals list also leaves out adult repos.
- API v1 may gain fields but never rename or remove them; breaking changes go to `/v2`. Update Docs `#badges` / `#api` with any change.

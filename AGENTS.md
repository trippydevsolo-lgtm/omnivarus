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
- Catalogue freshness: pages read only the database; `sweepRadar` (lease-guarded, called by the client when data is stale) is the only thing that pulls from GitHub in bulk. Why: page loads must never depend on GitHub being up.
- Signals (velocity, momentum) are computed in SQL inside `ingest_repos`; `src/lib/signals.ts` holds the display rules and mirrors the momentum formula for tests. Why: the database owns snapshot maths.
- Route files use flat dot names (`repo.$owner.$name.tsx`). Why: one convention per project.
- Loaders return `ensureQueryData(...)` and components pass it as `initialData` to `useSuspenseQuery`. Why: the router has no query dehydration, so this avoids a refetch during hydration.
- Dark-only theme; colours come from tokens in `src/styles.css` (`signal`, `hot`, `ice`, `warn`, `surface`); sector colours via the `hue-bg` / `hue-text` utilities and `--hue`.
- Auth: one `onAuthStateChange` listener in `__root.tsx` feeds `src/lib/session.ts`; components read `useSessionUser()`. All pages stay public; sign-in (`/auth`, Google + Lovable) only adds watchlist sync. Why: browsing must never require an account.
- Watchlist goes through `useWatchlist()` only (device storage signed out, `watchlist_items` signed in, device list uploaded on sign-in).
- Sectors live in `src/lib/sectors.ts`; a sector may have several GitHub queries and the sweep walks `SWEEP_TARGETS`. Why: adding a sector is one line and sweep rounds size themselves.
- Repo details (`repos.details`) are versioned (`v`); `loadRepo` refetches when the version is old or the data is over a day old. Why: changing the shape must not break stored rows.
- Dossier heuristics live in `src/lib/dossier.ts`, post-quantum rules (library list, score, grades, guide) in `src/lib/pq.ts`; both are pure and tested. Why: rules the owner cares about stay testable and out of components.
- Post-quantum scans run only through `runScan` in `src/lib/pq.server.ts`, behind sign-in and the `claim_scan` gap, search one algorithm name per request (GitHub code search mishandles OR), and are stored in `pq_scans`. Why: GitHub code search allows 10 requests a minute for the whole app.
- Community (messages, votes) is read and written from the browser client under RLS; the database stamps the author and enforces vote caps. Rooms are `repo:<owner/name lowercase>` and `sector:<name>`. Why: no server function can be tricked into posting as someone else.
- Shared UI lives in `src/components/kit.tsx` (PageHeader, Breadcrumbs, TileGrid/Tile, Panel, StateBox, `T` table classes, Bars, SwipeRow) and `repo-bits.tsx` (RepoLine, RepoCard, Spark, badges); pages compose these instead of restyling tiles, tables or empty/loading/error messages. Why: one look across every page.
- Tile grids use `border-l border-t` on the grid and `border-b border-r` on cells, never `gap-px` over a coloured background. Why: an odd number of cells must not leave a tinted hole.
- A value that is not measured yet renders as the "Warming up" state (`Tile pending`, `StateBox kind="warming"`), never as 0 or 0%. Why: building stats must not read as bad results.
- Breakpoints: phone under `md` (bottom tab bar, cards instead of tables, SwipeRow), tablet `md`–`xl` (nav row under the header, filters in a Sheet below `lg`), desktop `xl`+. Anything sticky or scroll-margined under the header uses `--header-h`. Why: the header height differs per breakpoint.
- List rows carry `spark` (recent star counts) added by `withSparks` on the server; components take `RepoLike`, where it is optional. Why: one extra query per list, not one per row.
- Colour: true black background with neutral near-black panels, neon-green `signal` (hue 152) everywhere, `hot` only for breakouts and the Q-day accent, `warn` only for review flags; sector hues stay in the 95–220 band from `sectorHue`. Why: the owner wants a restrained palette.
- Signal labels come only from `classifySignal` in `src/lib/signals.ts`; Breakout uses `measuredMomentum` (measured windows only), and `sector_breakdown` in SQL mirrors it. Why: the owner wants Breakout to mean recorded growth, and counts must match the badges.
- Term explanations live in `src/lib/glossary.ts` and are shown with `InfoTip` (also via the `info` prop on `Tile` and `Panel`). Why: one wording per term, and every pop-up is a real button with a label.
- Radar blips are buttons that open the `ContactDialog` summary; navigation to the dossier happens from inside it. Why: the owner wants click-to-open pop-ups, and touch users have no hover.

# Shared UI rules

- Shared UI lives in `src/components/kit.tsx` (PageHeader, Breadcrumbs, TileGrid/Tile, Panel, StateBox, `T` table classes, Bars, SwipeRow) and `repo-bits.tsx` (RepoLine, RepoCard, Spark, badges); pages compose these instead of restyling tiles, tables or empty/loading/error messages. Why: one look across every page.
- Tiles are open readouts: `TileGrid` gives each `Tile` one left rule and no box or fill; tables (`T`) have a top rule, no filled header and dashed row lines. Do not re-box them. Why: the owner asked for fewer boxes and a terminal-style look (19 Dec 2026).
- `RepoHover` (repo-bits) wraps repo name links in lists with a desktop-only preview built from the row already loaded; it never fetches. Fonts are self-hosted in `public/fonts` and declared in `src/styles.css`. Heavy below-the-fold parts load through `LazyInView` with a fallback that reserves their size.
- Home hero on `xl`+: `HeroFeed` rail | headline, search, stats | `HeroDossier` + hit rate; below `xl` the rail is hidden and the hit rate sits under the stats.
- Breakpoints: phone under `md` (bottom tab bar, cards instead of tables, SwipeRow), tablet `md`–`xl` (nav row under the header, filters in a Sheet below `lg`), desktop `xl`+. Anything sticky or scroll-margined under the header uses `--header-h`. Why: the header height differs per breakpoint.
- List rows carry `spark` (recent star counts) added by `withSparks` on the server; components take `RepoLike`, where it is optional. Why: one extra query per list, not one per row.
- Term explanations live in `src/lib/glossary.ts` and are shown with `InfoTip` (also via the `info` prop on `Tile` and `Panel`). Why: one wording per term, and every pop-up is a real button with a label.
- Radar blips are buttons that open the `ContactDialog` summary; navigation to the dossier happens from inside it. Why: the owner wants click-to-open pop-ups, and touch users have no hover.
- `Spark` renders nothing below two readings. Why: the owner found the empty dashed line looked broken.
- Terms, Privacy, Cookies and Disclaimer share `LegalPage` in `src/components/legal.tsx`; bump `LEGAL_UPDATED` when their text changes. Why: one layout and one date for all four.
- Radar blips closer than `CROWD` open a hotspot chooser of tap-friendly rows, and the radar has a List view of the same contacts. Why: reviewers could not tap crowded dots.
- The landing hero has one live indicator (the top bar status strip) and the radar stays a quiet secondary element beside the stats and the Loudest blip card. Why: live review feedback (15 Dec 2026).

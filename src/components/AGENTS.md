# Shared UI rules

- Shared UI lives in `src/components/kit.tsx` (PageHeader, Breadcrumbs, TileGrid/Tile, Panel, StateBox, `T` table classes, Bars, SwipeRow) and `repo-bits.tsx` (RepoLine, RepoCard, Spark, badges); pages compose these instead of restyling tiles, tables or empty/loading/error messages. Why: one look across every page.
- Tile grids use `border-l border-t` on the grid and `border-b border-r` on cells, never `gap-px` over a coloured background. Why: an odd number of cells must not leave a tinted hole.
- Breakpoints: phone under `md` (bottom tab bar, cards instead of tables, SwipeRow), tablet `md`–`xl` (nav row under the header, filters in a Sheet below `lg`), desktop `xl`+. Anything sticky or scroll-margined under the header uses `--header-h`. Why: the header height differs per breakpoint.
- List rows carry `spark` (recent star counts) added by `withSparks` on the server; components take `RepoLike`, where it is optional. Why: one extra query per list, not one per row.
- Term explanations live in `src/lib/glossary.ts` and are shown with `InfoTip` (also via the `info` prop on `Tile` and `Panel`). Why: one wording per term, and every pop-up is a real button with a label.
- Radar blips are buttons that open the `ContactDialog` summary; navigation to the dossier happens from inside it. Why: the owner wants click-to-open pop-ups, and touch users have no hover.
- `Spark` renders nothing below two readings. Why: the owner found the empty dashed line looked broken.
- Terms, Privacy, Cookies and Disclaimer share `LegalPage` in `src/components/legal.tsx`; bump `LEGAL_UPDATED` when their text changes. Why: one layout and one date for all four.
- Radar blips closer than `CROWD` open a hotspot chooser of tap-friendly rows, and the radar has a List view of the same contacts. Why: reviewers could not tap crowded dots.
- The landing hero has one live indicator (the top bar status strip) and the radar stays a quiet secondary element beside the stats and the Loudest blip card. Why: live review feedback (15 Dec 2026).

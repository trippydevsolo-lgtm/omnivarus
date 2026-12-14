# Data, scoring and job rules

- Sectors live in `src/lib/sectors.ts`; a sector may have several GitHub queries and the sweep walks `SWEEP_TARGETS`. Why: adding a sector is one line and sweep rounds size themselves.
- Repo details (`repos.details`) are versioned (`v`); `loadRepo` refetches when the version is old or the data is over a day old. Why: changing the shape must not break stored rows.
- Dossier heuristics live in `src/lib/dossier.ts`, post-quantum rules (library list, score, grades, guide) in `src/lib/pq.ts`; both are pure and tested. Why: rules the owner cares about stay testable and out of components.
- Post-quantum scans run only through `runScan` in `src/lib/pq.server.ts`, behind sign-in and the `claim_scan` gap, search one algorithm name per request (GitHub code search mishandles OR), and are stored in `pq_scans`. Why: GitHub code search allows 10 requests a minute for the whole app.
- Early Signal rules (weights, thresholds, warm-up, hit rules, "why it's rising" text) live in `src/lib/early.ts`, pure and tested; the jobs that feed it are in `src/lib/early.server.ts`. SQL only gathers inputs (`early_inputs`) and stores results (`store_early`, which also logs calls and outcomes). Why: one formula, in one tested place.
- Background work runs through `/api/public/jobs/tick` (two hourly managed schedules: `readings`, `signals`) and also rides on `sweepRadar`; every step takes its own `claim_job` lease. Why: readings must build up with no visitors, and overlapping callers must not double the work.
- Rows in `calls` are never edited or deleted apart from filling in the 7- and 30-day star counts. Why: the track record is a public receipt.

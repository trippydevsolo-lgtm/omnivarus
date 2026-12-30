# Snapshot retention plan

Status: steps 1 and 3 are applied; step 2 is still a plan. Any further database change below needs its own approval and runs as a guarded migration.

## What happens today

- Every hourly reading writes one row per repo to `repo_snapshots` (repo_id, taken_at, stars, forks).
- `ingest_repos` ends with `DELETE FROM public.repo_snapshots WHERE taken_at < now() - interval '30 days'`. The public Docs say hourly readings are kept 30 days and one reading per repo per day is kept long term.
- Measured on 28 Dec 2026 (read-only): 710,453 rows, 66 MB with indexes (about 93 bytes a row), 2,638 repos with readings, 48,144 new rows in 24 hours, oldest row 14 Dec 2026 10:13 UTC. Whole database: 106 MB.

## What needs which readings

| Reader                           | Oldest reading it needs                                          |
| -------------------------------- | ---------------------------------------------------------------- |
| Momentum 1h / 24h / 7d windows   | 8 days (stale cut-offs 3 h / 30 h / 8 d)                         |
| Movers (7-day gain)              | 8 days                                                           |
| Call 7-day grade                 | the latest reading in (called_at + 7 d − 3 h, called_at + 7 d]   |
| Call 30-day grade                | the latest reading in (called_at + 30 d − 3 h, called_at + 30 d] |
| Dossier star chart, 30-day range | 30 days, any density                                             |

Call grading is safe under the 30-day delete: a reading taken at a Call's day 30 is only deleted 30 days after that, so grading would have to stall for a month to lose it. Any thinning of readings (step 2) must still leave Call windows alone, because a 3-hour window can easily hold no reading once rows are thinned.

## Projection

At today's write rate the table plateaus once the first deletes start (from about 13 Jan 2027): 30 × 48,144 ≈ 1.44 M rows ≈ 135 MB, so the whole database lands near 175 MB. It grows in step with the number of tracked repos: doubling them doubles the plateau.

## Plan

1. **Before the first deletes: the `taken_at` index.** Done: applied 28 Dec 2026 as `0050_add_repo_snapshots_taken_at_index.sql` (`repo_snapshots_taken_at_idx`), so the hourly `taken_at < …` delete won't scan the whole table.
2. **Downsample only when needed.** Trigger: snapshots past 250 MB, or tracked repos past about 5,000. Then thin readings older than 8 days to one per repo per 6 hours (keep the last reading of each 6-hour block), still excluding repos with an ungraded Call. That cuts the plateau by about 60% while momentum, Movers and Calls keep every reading they use; the 30-day dossier chart gets 4 points a day instead of 24.
3. **Longer history: daily closes kept long term.** Done: applied 30 Dec 2026 as `0055_keep_repo_daily_closes.sql`. Table `repo_daily` (repo_id, day, stars, forks, taken_at; primary key (repo_id, day); no foreign key, so history survives a removed repo; RLS on, no policies, server-only) holds the last reading of each repo's UTC day. The `repo_snapshots_record_daily` trigger (after insert on `repo_snapshots`, security definer `record_repo_daily()`) upserts each new reading's day and replaces the stored row only when the new `taken_at` is the same or later. Backfilled from every reading on file: 37,858 rows for 2,831 repos, 14 to 30 Dec 2026, equal to the distinct (repo, UTC day) pairs in `repo_snapshots`; 3.4 MB with its index. About 2,800 rows a day, roughly 95 MB a year at today's repo count. The 30-day delete in `ingest_repos` and `repo_day_close()` are unchanged, and no page, score, label, flag or Call reads `repo_daily` yet: a 90-day or 1-year dossier chart would be a separate change.

4. **Off-site copy.** Done in code on 30 Dec 2026 (no database change): the `drive-backup` App Workflow copies `repo_daily`, `early_daily`, `early_history` (last 44 days), `calls` and `sector_daily` to the owner's Google Drive folder "Omnivarus backups" every Sunday shortly after 03:00 UTC, once published. One gzip CSV per table (split at 50,000 rows) in a `backup-YYYY-MM-DD` folder with a `manifest.json`; finished UTC days only; row counts checked against the database before the copy counts. Keeps the 8 newest copies plus the first of each month; older ones go to the Drive bin. `repo_snapshots` is left out. Test copy made 30 Dec 2026: 35,029 + 20 + 29,896 + 7 + 420 rows, 472 KB in total, all matching the database.

## Draft SQL (not a migration, not applied)

```sql
-- Step 2 (only once the trigger is hit): thin 8–30 day readings to one per 6 hours
DELETE FROM public.repo_snapshots s
 USING (
   SELECT repo_id, taken_at,
          row_number() OVER (
            PARTITION BY repo_id, date_trunc('day', taken_at), floor(extract(hour FROM taken_at) / 6)
            ORDER BY taken_at DESC) AS rn
     FROM public.repo_snapshots
    WHERE taken_at < now() - interval '8 days'
      AND taken_at >= now() - interval '30 days'
 ) k
 WHERE s.repo_id = k.repo_id AND s.taken_at = k.taken_at AND k.rn > 1
   AND NOT EXISTS (
     SELECT 1 FROM public.calls c
      WHERE c.repo_id = s.repo_id AND c.stars_30d IS NULL
   );
```

It needs the usual guard: a dry-run count first, an upper bound on rows deleted, and a read-back. No score, label, flag or Call grade changes.

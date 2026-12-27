-- Global oldest-reading lookups order the whole table by taken_at (early.server.ts, radar.functions.ts).
-- The primary key (repo_id, taken_at) already covers per-repo dossier reads.
-- Future retention deletes that filter on taken_at use this index too.
-- Written only: do not apply from this change. repo_snapshots has about 670k rows; applying takes a short lock.
create index if not exists repo_snapshots_taken_at_idx on public.repo_snapshots (taken_at);

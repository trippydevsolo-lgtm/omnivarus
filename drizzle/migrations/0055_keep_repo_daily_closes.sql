-- Daily closes kept for good: one row per repo per UTC day, the last reading of that day.
-- repo_snapshots (hourly readings) is still deleted after 30 days by ingest_repos; this table is not.
-- Server-only, write-only history: no score, label, flag, Call or page reads it.
-- No foreign key to repos on purpose: the history stays if a repo row goes away.
create table public.repo_daily (
  repo_id bigint not null,
  day date not null,
  stars integer not null,
  forks integer not null,
  taken_at timestamptz not null,
  primary key (repo_id, day)
);

comment on table public.repo_daily is
  'Server-only. Last reading per repo per UTC day, kept long term. Filled by trigger repo_snapshots_record_daily; never deleted by the 30-day snapshot clean-up.';

alter table public.repo_daily enable row level security;
revoke all on public.repo_daily from anon, authenticated;
grant all on public.repo_daily to service_role;

create or replace function public.record_repo_daily()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.repo_daily (repo_id, day, stars, forks, taken_at)
  values (new.repo_id, (new.taken_at at time zone 'utc')::date, new.stars, new.forks, new.taken_at)
  on conflict (repo_id, day) do update set
    stars = excluded.stars, forks = excluded.forks, taken_at = excluded.taken_at
  where excluded.taken_at >= public.repo_daily.taken_at;
  return null;
end;
$$;

revoke all on function public.record_repo_daily() from public, anon, authenticated;

-- Created before the backfill: it holds new readings back until this migration commits,
-- so no reading can land between the backfill and the trigger.
create trigger repo_snapshots_record_daily
  after insert on public.repo_snapshots
  for each row
  execute function public.record_repo_daily();

-- Backfill every day on file: the last reading of each repo's UTC day.
insert into public.repo_daily (repo_id, day, stars, forks, taken_at)
select distinct on (s.repo_id, (s.taken_at at time zone 'utc')::date)
  s.repo_id, (s.taken_at at time zone 'utc')::date, s.stars, s.forks, s.taken_at
from public.repo_snapshots s
order by s.repo_id, (s.taken_at at time zone 'utc')::date, s.taken_at desc
on conflict (repo_id, day) do update set
  stars = excluded.stars, forks = excluded.forks, taken_at = excluded.taken_at
where excluded.taken_at >= public.repo_daily.taken_at;
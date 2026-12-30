-- Daily Early Signal history, so the formula can be backtested against what happened next.
-- One row per repo per UTC day: the last score of that day (each hourly recompute overwrites
-- that day's row). Only the part scores are kept (early_parts->'p'), not the raw facts, to stay
-- small (about 2,700 rows a day). Server-only: nothing reads it on the site yet. Write-only
-- history: no score, label, flag or Call reads this table.
create table public.early_daily (
  day date not null,
  repo_id bigint not null,
  score smallint,
  conf smallint,
  prev smallint,
  days real,
  parts jsonb,
  stars integer,
  sector text,
  flagged boolean not null default false,
  scored_at timestamptz,
  recorded_at timestamptz not null default now(),
  primary key (day, repo_id)
);

alter table public.early_daily enable row level security;
revoke all on public.early_daily from anon, authenticated;
grant all on public.early_daily to service_role;

create or replace function public.record_early_daily()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.early_daily
    (day, repo_id, score, conf, prev, days, parts, stars, sector, flagged, scored_at, recorded_at)
  values (
    (new.early_at at time zone 'utc')::date, new.id, new.early_score, new.early_conf,
    new.early_prev, new.early_days, new.early_parts -> 'p', new.stars, new.sector,
    coalesce(new.flagged, false), new.early_at, now()
  )
  on conflict (day, repo_id) do update set
    score = excluded.score, conf = excluded.conf, prev = excluded.prev, days = excluded.days,
    parts = excluded.parts, stars = excluded.stars, sector = excluded.sector,
    flagged = excluded.flagged, scored_at = excluded.scored_at, recorded_at = excluded.recorded_at;
  return null;
end;
$$;

revoke all on function public.record_early_daily() from public, anon, authenticated;

create trigger repos_record_early_daily
  after insert or update of early_at on public.repos
  for each row
  when (new.early_at is not null and new.early_score is not null)
  execute function public.record_early_daily();

-- Start today with the scores as they stand.
insert into public.early_daily
  (day, repo_id, score, conf, prev, days, parts, stars, sector, flagged, scored_at)
select (early_at at time zone 'utc')::date, id, early_score, early_conf, early_prev, early_days,
  early_parts -> 'p', stars, sector, coalesce(flagged, false), early_at
from public.repos
where early_at is not null and early_score is not null
on conflict (day, repo_id) do nothing;

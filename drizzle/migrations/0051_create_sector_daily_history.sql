create table public.sector_daily (
  day date not null,
  sector text not null,
  repos integer not null check (repos >= 0),
  stars_measured integer not null check (stars_measured >= 0),
  stars_gained integer not null check (stars_gained >= 0),
  median_growth double precision,
  median_momentum double precision,
  breakout integer,
  climbing integer,
  steady integer,
  cooling integer,
  source text not null check (source in ('backfill', 'daily')),
  recorded_at timestamptz not null default now(),
  primary key (day, sector)
);

alter table public.sector_daily enable row level security;

create policy "Sector history is public"
  on public.sector_daily for select
  to anon, authenticated
  using (true);

grant select on public.sector_daily to anon, authenticated;
grant all on public.sector_daily to service_role;

create or replace function public.repo_day_close(from_day date, to_day date)
returns table (repo_id bigint, day date, stars integer)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (s.repo_id, (s.taken_at at time zone 'utc')::date)
    s.repo_id,
    (s.taken_at at time zone 'utc')::date as day,
    s.stars
  from public.repo_snapshots s
  where s.taken_at >= (from_day::timestamp at time zone 'utc')
    and s.taken_at < ((to_day + 1)::timestamp at time zone 'utc')
  order by s.repo_id, (s.taken_at at time zone 'utc')::date, s.taken_at desc
$$;

revoke all on function public.repo_day_close(date, date) from public, anon, authenticated;
grant execute on function public.repo_day_close(date, date) to service_role;
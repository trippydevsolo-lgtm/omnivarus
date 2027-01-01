-- Rising builders, measured over the last 7 days instead of the repo's whole life.
-- A builder is rising when their newest repo (created in the last 365 days) gained stars over the
-- last 7 UTC days faster than the middle lifetime stars/day of their older tracked repos.
-- The 7-day gain is today's stars minus the repo's daily close 7 days ago (repo_daily, 0055);
-- a repo younger than 7 days counts every star since it was created, over its age.
-- A repo with no close 7 days ago and older than 7 days is left out: its week was not measured.
-- Display only: no score, label, flag or Call reads this function or rising_daily.
create or replace function public.rising_builders(max_rows integer default 40)
returns jsonb language sql stable set search_path = public as $fn$
  with newest as (
    select distinct on (owner) id, owner, avatar_url, name, sector, stars, repo_created_at
    from public.repos_listed where not archived and repo_created_at > now() - interval '365 days'
    order by owner, repo_created_at desc
  ),
  hist as (
    select n.id, count(*)::int as older, percentile_cont(0.5) within group (order by r.stars_per_day) as median
    from newest n join public.repos_listed r on r.owner = n.owner and r.id <> n.id and r.repo_created_at < n.repo_created_at and not r.archived
    group by n.id having count(*) >= 2
  ),
  week as (
    select n.id, h.older, h.median,
      case when n.repo_created_at > now() - interval '7 days' then 0
        else (select d.stars from public.repo_daily d
              where d.repo_id = n.id and d.day <= (now() at time zone 'utc')::date - 7
              order by d.day desc limit 1) end as base,
      least(7, greatest(extract(epoch from now() - n.repo_created_at) / 86400, 1))::float8 as days
    from newest n join hist h on h.id = n.id
  )
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select n.owner, n.avatar_url, n.name, n.sector, n.stars,
      (n.stars - w.base)::int as gain, w.days,
      (n.stars - w.base) / w.days as rate,
      n.repo_created_at, w.older, w.median
    from newest n join week w on w.id = n.id
    where w.base is not null and n.stars - w.base > 0
    order by (n.stars - w.base) / w.days / greatest(w.median, 0.1) desc
    limit least(greatest(max_rows, 1), 100)
  ) x;
$fn$;

-- Rising history: the Rising list as it stood on each UTC day. Add-only: the first record of a day
-- is kept and never changed; nobody, not even the server, can update or delete a row.
-- History starts the day this ships; earlier days are not rebuilt.
-- Same rules as the page: at least 2 older repos, at least 3 stars/day this week, at least 2x usual.
create table public.rising_daily (
  day date not null,
  rank integer not null,
  owner text not null,
  name text not null,
  sector text,
  stars integer not null,
  gain integer not null,
  days double precision not null,
  rate double precision not null,
  median double precision not null,
  older integer not null,
  ratio double precision not null,
  recorded_at timestamptz not null default now(),
  primary key (day, owner)
);
create index rising_daily_day_rank on public.rising_daily (day desc, rank);

alter table public.rising_daily enable row level security;
revoke all on public.rising_daily from public, anon, authenticated, service_role;
grant select, insert on public.rising_daily to service_role;

comment on table public.rising_daily is
  'Server-only, add-only. The Rising builders list per UTC day (first record of the day wins). Display only: no score, label, flag or Call reads it.';

-- Records today's Rising list once; later calls the same day change nothing. Returns rows added.
create or replace function public.record_rising_daily()
returns integer language plpgsql security definer set search_path = public as $fn$
declare added integer;
begin
  insert into public.rising_daily (day, rank, owner, name, sector, stars, gain, days, rate, median, older, ratio)
  select (now() at time zone 'utc')::date,
    row_number() over (order by q.ratio desc, q.owner)::int,
    q.owner, q.name, q.sector, q.stars, q.gain, q.days, q.rate, q.median, q.older, q.ratio
  from (
    select r->>'owner' as owner, r->>'name' as name, r->>'sector' as sector,
      (r->>'stars')::int as stars, (r->>'gain')::int as gain, (r->>'days')::float8 as days,
      (r->>'rate')::float8 as rate, (r->>'median')::float8 as median, (r->>'older')::int as older,
      (r->>'rate')::float8 / greatest((r->>'median')::float8, 0.1) as ratio
    from jsonb_array_elements(public.rising_builders(100)) r
  ) q
  where q.older >= 2 and q.rate >= 3 and q.ratio >= 2
  on conflict (day, owner) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$fn$;
revoke all on function public.record_rising_daily() from public, anon, authenticated;
grant execute on function public.record_rising_daily() to service_role;

-- First day on file: today's list.
select public.record_rising_daily();
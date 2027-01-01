-- Evidence history: what outside evidence (Hacker News, notable stargazers) each repo had on each
-- UTC day it was checked. Add-only: the first check of a day is kept and never changed; nobody,
-- not even the server, can update or delete a row. Display only: no score, label, flag or Call
-- reads this table. History starts the day this ships; earlier days are not rebuilt.
create table public.evidence_daily (
  day date not null,
  repo_id bigint not null,
  checked_at timestamptz not null,
  hn_points integer not null default 0,
  notable_count integer not null default 0,
  ext jsonb not null,
  recorded_at timestamptz not null default now(),
  primary key (day, repo_id)
);
create index evidence_daily_repo on public.evidence_daily (repo_id, day desc);

alter table public.evidence_daily enable row level security;
revoke all on public.evidence_daily from public, anon, authenticated, service_role;
grant select on public.evidence_daily to anon, authenticated, service_role;
grant insert on public.evidence_daily to service_role;
create policy "evidence history is public" on public.evidence_daily for select using (true);

create or replace function public.record_evidence_daily()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.evidence_daily (day, repo_id, checked_at, hn_points, notable_count, ext)
  values (
    (new.ext_at at time zone 'utc')::date, new.id, new.ext_at,
    coalesce((new.ext -> 'hn' ->> 'points')::int, 0),
    coalesce((new.ext -> 'notable' ->> 'count')::int, 0),
    new.ext
  )
  on conflict (day, repo_id) do nothing;
  return null;
end;
$$;
revoke all on function public.record_evidence_daily() from public, anon, authenticated;

create trigger repos_record_evidence_daily
  after insert or update of ext_at on public.repos
  for each row
  when (new.ext_at is not null and new.ext is not null)
  execute function public.record_evidence_daily();

-- First snapshot: each repo's latest stored check, dated by when that check ran.
insert into public.evidence_daily (day, repo_id, checked_at, hn_points, notable_count, ext)
select (ext_at at time zone 'utc')::date, id, ext_at,
  coalesce((ext -> 'hn' ->> 'points')::int, 0),
  coalesce((ext -> 'notable' ->> 'count')::int, 0), ext
from public.repos
where ext_at is not null and ext is not null
on conflict (day, repo_id) do nothing;

comment on table public.evidence_daily is 'Add-only daily evidence history (HN, notable stargazers). Public read. No score, label, flag or Call reads it.';
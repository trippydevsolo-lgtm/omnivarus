create table public.builder_followers (
  login text not null,
  day date not null default ((now() at time zone 'utc'))::date,
  followers integer not null,
  primary key (login, day)
);
alter table public.builder_followers enable row level security;
revoke all on public.builder_followers from anon, authenticated;

insert into public.builder_followers (login, followers)
select login, max(followers) from public.repo_builders where followers is not null group by login;

create or replace function public.store_builders(repo bigint, payload jsonb) returns void
language sql set search_path = public as $$
  insert into public.repo_builders (repo_id, login, commits, first_commit_at, followers, is_owner, move, moved_at, seen_at)
  select repo, p->>'login', coalesce((p->>'commits')::int, 0), (p->>'first_commit_at')::timestamptz, (p->>'followers')::int,
         coalesce((p->>'is_owner')::boolean, false), p->>'move', case when p->>'move' is null then null else now() end, now()
  from jsonb_array_elements(payload) p
  on conflict (repo_id, login) do update set
    commits = excluded.commits,
    first_commit_at = least(public.repo_builders.first_commit_at, excluded.first_commit_at),
    followers = coalesce(excluded.followers, public.repo_builders.followers),
    is_owner = excluded.is_owner,
    move = coalesce(public.repo_builders.move, excluded.move),
    moved_at = coalesce(public.repo_builders.moved_at, excluded.moved_at),
    seen_at = now();
  insert into public.builder_followers (login, followers)
  select distinct on (p->>'login') p->>'login', (p->>'followers')::int
  from jsonb_array_elements(payload) p where p->>'followers' is not null
  on conflict (login, day) do update set followers = excluded.followers;
$$;

create function public.follower_trends(max_rows integer default 100) returns jsonb
language sql stable set search_path = public as $$
  with latest as (select distinct on (login) login, followers, day from public.builder_followers order by login, day desc),
  base as (select distinct on (login) login, followers, day from public.builder_followers where day > current_date - 30 order by login, day asc)
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select l.login, l.followers, b.followers as before, (l.day - b.day) as days
    from latest l join base b using (login)
    order by (l.followers - b.followers) desc, l.followers desc
    limit least(greatest(max_rows, 1), 200)) x;
$$;
revoke execute on function public.follower_trends(integer) from public, anon, authenticated;
grant execute on function public.follower_trends(integer) to service_role;
revoke execute on function public.store_builders(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.store_builders(bigint, jsonb) to service_role;
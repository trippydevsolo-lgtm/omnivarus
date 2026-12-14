create table public.repo_builders (
  repo_id bigint not null references public.repos(id) on delete cascade,
  login text not null,
  commits integer not null default 0,
  first_commit_at timestamptz,
  followers integer,
  is_owner boolean not null default false,
  move text check (move in ('started', 'joined')),
  moved_at timestamptz,
  seen_at timestamptz not null default now(),
  primary key (repo_id, login)
);
create index repo_builders_login_idx on public.repo_builders (lower(login));
create index repo_builders_move_idx on public.repo_builders (moved_at desc) where move is not null;
alter table public.repo_builders enable row level security;
revoke all on public.repo_builders from anon, authenticated;

create table public.followed_builders (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  login text not null check (login ~ '^[A-Za-z0-9-]{1,39}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, login)
);
alter table public.followed_builders enable row level security;
revoke all on public.followed_builders from anon;
grant select, insert, delete on public.followed_builders to authenticated;
create policy "Members read own follows" on public.followed_builders for select to authenticated using (user_id = (select auth.uid()));
create policy "Members follow as themselves" on public.followed_builders for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Members remove own follows" on public.followed_builders for delete to authenticated using (user_id = (select auth.uid()));

create function public.store_builders(repo bigint, payload jsonb) returns void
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
$$;

create function public.builder_graph(max_builders integer default 30) returns jsonb
language sql stable set search_path = public as $$
  with b as (
    select login, count(*)::int as repos, sum(commits)::int as commits, max(followers) as followers
    from public.repo_builders where commits > 0 or is_owner
    group by login order by count(*) desc, sum(commits) desc, login limit least(greatest(max_builders, 1), 60)
  ),
  l as (select rb.login, rb.repo_id, rb.commits from public.repo_builders rb join b on b.login = rb.login where rb.commits > 0 or rb.is_owner),
  r as (select id, full_name, owner, name, sector, stars from public.repos where id in (select repo_id from l))
  select jsonb_build_object(
    'builders', coalesce((select jsonb_agg(to_jsonb(b)) from b), '[]'::jsonb),
    'repos', coalesce((select jsonb_agg(to_jsonb(r)) from r), '[]'::jsonb),
    'links', coalesce((select jsonb_agg(to_jsonb(l)) from l), '[]'::jsonb));
$$;

create function public.rising_builders(max_rows integer default 40) returns jsonb
language sql stable set search_path = public as $$
  with newest as (
    select distinct on (owner) id, owner, avatar_url, name, sector, stars, stars_per_day, repo_created_at
    from public.repos where not archived and repo_created_at > now() - interval '365 days'
    order by owner, repo_created_at desc
  ),
  hist as (
    select n.id, count(*)::int as older, percentile_cont(0.5) within group (order by r.stars_per_day) as median
    from newest n join public.repos r on r.owner = n.owner and r.id <> n.id and r.repo_created_at < n.repo_created_at and not r.archived
    group by n.id having count(*) >= 2
  )
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select n.owner, n.avatar_url, n.name, n.sector, n.stars, n.stars_per_day as rate, n.repo_created_at, h.older, h.median
    from newest n join hist h on h.id = n.id
    order by n.stars_per_day / greatest(h.median, 0.01) desc
    limit least(greatest(max_rows, 1), 100)
  ) x;
$$;

create function public.builder_profile(who text) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'followers', (select max(followers) from public.repo_builders where lower(login) = lower(who)),
    'contributes', coalesce((
      select jsonb_agg(jsonb_build_object('full_name', r.full_name, 'owner', r.owner, 'name', r.name, 'stars', r.stars, 'sector', r.sector, 'commits', rb.commits) order by rb.commits desc)
      from public.repo_builders rb join public.repos r on r.id = rb.repo_id
      where lower(rb.login) = lower(who) and lower(r.owner) <> lower(who) and rb.commits > 0), '[]'::jsonb),
    'collaborators', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select o.login, count(*)::int as shared
        from public.repo_builders me join public.repo_builders o on o.repo_id = me.repo_id and lower(o.login) <> lower(who)
        where lower(me.login) = lower(who)
        group by o.login order by count(*) desc, o.login limit 12) x), '[]'::jsonb),
    'calls', coalesce((
      select jsonb_agg(jsonb_build_object('s', c.stars_at_call, 's7', c.stars_7d, 's30', c.stars_30d))
      from public.calls c join public.repos r on r.id = c.repo_id where lower(r.owner) = lower(who)), '[]'::jsonb));
$$;

revoke execute on function public.store_builders(bigint, jsonb), public.builder_graph(integer), public.rising_builders(integer), public.builder_profile(text) from public, anon, authenticated;
grant execute on function public.store_builders(bigint, jsonb), public.builder_graph(integer), public.rising_builders(integer), public.builder_profile(text) to service_role;

update public.repos set ext_at = null where ext_at is not null;
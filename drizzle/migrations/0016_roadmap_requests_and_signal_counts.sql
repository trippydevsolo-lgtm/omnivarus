create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Members read own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'trippydevsolo@gmail.com'
on conflict do nothing;

create table public.feature_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null check (char_length(title) between 8 and 120),
  body text not null default '' check (char_length(body) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'planned', 'shipped', 'rejected')),
  auto boolean not null default false,
  reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index feature_requests_user_idx on public.feature_requests (user_id, created_at desc);
create index feature_requests_status_idx on public.feature_requests (status, created_at desc);
grant select, update, delete on public.feature_requests to authenticated;
grant all on public.feature_requests to service_role;
alter table public.feature_requests enable row level security;
create policy "Members read own requests, admins read all" on public.feature_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins change requests" on public.feature_requests
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins remove requests" on public.feature_requests
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.roadmap_votes (
  user_id uuid not null default auth.uid(),
  target text not null check (target ~ '^(item|req):[a-z0-9-]{1,80}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, target)
);
create index roadmap_votes_target_idx on public.roadmap_votes (target);
grant select, insert, delete on public.roadmap_votes to authenticated;
grant all on public.roadmap_votes to service_role;
alter table public.roadmap_votes enable row level security;
create policy "Members read own roadmap votes" on public.roadmap_votes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Members vote as themselves on the roadmap" on public.roadmap_votes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Members remove own roadmap votes" on public.roadmap_votes
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.request_log (
  id bigint generated always as identity primary key,
  request_id uuid,
  user_id uuid,
  title text not null,
  decision text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create index request_log_user_idx on public.request_log (user_id, created_at desc);
create index request_log_created_idx on public.request_log (created_at desc);
grant select on public.request_log to authenticated;
grant all on public.request_log to service_role;
alter table public.request_log enable row level security;
create policy "Admins read the decision log" on public.request_log
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Public feed: approved, planned and shipped requests, plus the caller's own. Never the author.
create or replace function public.roadmap_requests()
returns table (id uuid, title text, body text, status text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = public
as $$
  select r.id, r.title, r.body, r.status, r.created_at, (r.user_id = auth.uid()) as mine
    from public.feature_requests r
   where r.status in ('approved', 'planned', 'shipped') or r.user_id = auth.uid()
   order by r.created_at desc
   limit 300
$$;
revoke execute on function public.roadmap_requests() from public;
grant execute on function public.roadmap_requests() to anon, authenticated, service_role;

-- Vote totals per roadmap item or request, and whether the caller voted. Never who voted.
create or replace function public.roadmap_vote_totals()
returns table (target text, votes bigint, voted boolean)
language sql stable security definer set search_path = public
as $$
  select v.target, count(*) as votes, coalesce(bool_or(v.user_id = auth.uid()), false) as voted
    from public.roadmap_votes v
   group by v.target
$$;
revoke execute on function public.roadmap_vote_totals() from public;
grant execute on function public.roadmap_vote_totals() to anon, authenticated, service_role;

-- Every admin change to a request is written to the decision log.
create or replace function public.log_request_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if auth.uid() is not null then
      insert into public.request_log (request_id, user_id, title, decision, reason)
      values (old.id, auth.uid(), old.title, 'admin: removed', '');
    end if;
    return old;
  end if;
  if new.status is distinct from old.status then
    new.decided_at := now();
    if auth.uid() is not null then
      insert into public.request_log (request_id, user_id, title, decision, reason)
      values (new.id, auth.uid(), new.title, 'admin: ' || new.status, coalesce(new.reason, ''));
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.log_request_change() from public, anon, authenticated;
create trigger feature_requests_log_change
  before update or delete on public.feature_requests
  for each row execute function public.log_request_change();

-- Label counts across every tracked repo; mirrors classifySignal in src/lib/signals.ts.
create or replace function public.signal_counts()
returns jsonb language sql stable set search_path = public
as $$
  with s as (
    select (r.v24h_measured and r.v24h < 0) as cooling,
           r.momentum,
           (3 * case when r.v1h_measured then r.v1h else 0 end
            + 1.5 * case when r.v24h_measured then r.v24h else 0 end
            + 0.5 * case when r.v7d_measured then r.v7d else 0 end) as mm
      from public.repos r
  )
  select jsonb_build_object(
    'total', count(*),
    'cooling', count(*) filter (where cooling),
    'breakout', count(*) filter (where not cooling and mm >= 25),
    'climbing', count(*) filter (where not cooling and mm < 25 and momentum >= 5),
    'steady', count(*) filter (where not cooling and mm < 25 and momentum < 5)
  ) from s
$$;
grant execute on function public.signal_counts() to anon, authenticated, service_role;
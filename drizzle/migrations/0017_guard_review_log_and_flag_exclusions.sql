create view public.repos_visible with (security_invoker = on) as select * from public.repos where not flagged;
grant select on public.repos_visible to anon, authenticated, service_role;

create table public.guard_log (
  id bigint generated always as identity primary key,
  repo_id bigint,
  full_name text,
  action text not null,
  reason text not null,
  created_at timestamptz not null default now()
);
alter table public.guard_log enable row level security;
grant select on public.guard_log to authenticated;
grant all on public.guard_log to service_role;
create policy "Admins read the guard log" on public.guard_log for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
create index guard_log_created_idx on public.guard_log (created_at desc);

alter table public.repo_reports add column status text not null default 'open';
alter table public.repo_reports add column reviewed_at timestamptz;
alter table public.repo_reports add column admin_note text;
alter table public.repo_reports add constraint repo_reports_status_check check (status in ('open','reviewed','dismissed'));
grant select, update on public.repo_reports to authenticated;
create policy "Admins read all reports" on public.repo_reports for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
create policy "Admins update reports" on public.repo_reports for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

do $$
declare f record; def text;
begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('trending_authors','rising_builders','builder_profile','sector_breakdown','radar_overview','signal_counts')
  loop
    def := pg_get_functiondef(f.oid);
    def := regexp_replace(def, '(from|join)\s+(public\.)?repos\M', '\1 public.repos_visible', 'gi');
    execute def;
  end loop;
end $$;

create or replace function public.builder_graph(max_builders integer default 30)
 returns jsonb language sql stable set search_path to 'public'
as $function$
  with rb as (
    select x.login, x.repo_id, x.commits, x.followers from public.repo_builders x
    join public.repos_visible v on v.id = x.repo_id where x.commits > 0 or x.is_owner
  ),
  b as (
    select login, count(*)::int as repos, sum(commits)::int as commits, max(followers) as followers
    from rb group by login order by count(*) desc, sum(commits) desc, login limit least(greatest(max_builders, 1), 60)
  ),
  l as (select rb.login, rb.repo_id, rb.commits from rb join b on b.login = rb.login),
  r as (select id, full_name, owner, name, sector, stars from public.repos_visible where id in (select repo_id from l))
  select jsonb_build_object(
    'builders', coalesce((select jsonb_agg(to_jsonb(b)) from b), '[]'::jsonb),
    'repos', coalesce((select jsonb_agg(to_jsonb(r)) from r), '[]'::jsonb),
    'links', coalesce((select jsonb_agg(to_jsonb(l)) from l), '[]'::jsonb));
$function$;
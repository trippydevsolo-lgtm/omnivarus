-- A member may only test their own role. Server-side callers (service role, jobs, triggers) are unaffected.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$
  select (
      _user_id = (select auth.uid())
      or coalesce((select auth.role()), '') not in ('authenticated', 'anon')
    )
    and exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- Only the maintenance banner setting is public. Other settings are for admins and the server.
drop policy if exists "Anyone can read site settings" on public.site_settings;
create policy "Visitors read the maintenance setting" on public.site_settings
  for select to anon
  using (key = 'maintenance');
create policy "Members read the maintenance setting, admins read all" on public.site_settings
  for select to authenticated
  using (key = 'maintenance' or (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
-- From 0040_write_guards.sql, part 3 only (25 Dec 2026). Parts 1 (repo_votes) and 2 (messages) are not applied:
-- repo_votes_stamp and messages_stamp_author already set those columns on insert, and members cannot update either table.

-- 3. repo_reports: members can only file an open report; review fields are admin-only.
create or replace function public.repo_reports_member_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and coalesce(auth.role(), '') <> 'service_role' then
    new.status := 'open';
    new.admin_note := null;
    new.reviewed_at := null;
    new.created_at := now();
    select r.full_name into new.full_name from public.repos r where r.id = new.repo_id;
  end if;
  return new;
end $$;
drop trigger if exists repo_reports_member_fields on public.repo_reports;
create trigger repo_reports_member_fields before insert on public.repo_reports
  for each row execute function public.repo_reports_member_fields();
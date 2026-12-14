drop policy if exists "Anyone can read messages" on public.messages;

create policy "Members read own messages" on public.messages
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.room_messages(room_name text default null, max_rows integer default 100)
returns table(id uuid, room text, author_name text, author_avatar text, body text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = public
as $$
  select m.id, m.room, m.author_name, m.author_avatar, m.body, m.created_at,
         coalesce(m.user_id = (select auth.uid()), false) as mine
  from public.messages m
  where room_name is null or m.room = room_name
  order by m.created_at desc
  limit least(greatest(coalesce(max_rows, 100), 1), 200);
$$;

revoke execute on function public.room_messages(text, integer) from public;
grant execute on function public.room_messages(text, integer) to anon, authenticated, service_role;
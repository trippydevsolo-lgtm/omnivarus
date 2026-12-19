create or replace function public.screener_most_watched(p_like text, p_sector text, p_lang text, p_flagged boolean, p_adult boolean, p_asc boolean, p_limit integer, p_offset integer)
returns table(id bigint, watchers integer, total bigint)
language sql stable security definer set search_path = public as $fn$
  with w as (
    select lower(i.full_name) as k, count(distinct i.user_id)::integer as c
    from public.watchlist_items i group by 1
  ),
  f as (
    select r.id, r.momentum, r.stars, coalesce(w.c, 0) as watchers
    from public.repos r left join w on w.k = lower(r.full_name)
    where (p_like = '' or r.full_name ilike p_like or r.description ilike p_like)
      and (p_sector = '' or r.sector = p_sector)
      and (p_lang = '' or r.language = p_lang)
      and (p_flagged or r.flagged = false)
      and (p_adult or not public.is_adult_repo(r.full_name, r.description, r.topics))
  )
  select f.id::bigint, f.watchers, count(*) over ()
  from f
  order by (case when p_asc then f.watchers else -f.watchers end), f.momentum desc, f.stars desc, f.id
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$fn$;
revoke execute on function public.screener_most_watched(text, text, text, boolean, boolean, boolean, integer, integer) from public;
grant execute on function public.screener_most_watched(text, text, text, boolean, boolean, boolean, integer, integer) to anon, authenticated, service_role;
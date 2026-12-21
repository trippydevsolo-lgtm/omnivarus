-- Screener sorts by 7-day community vote totals (Most boosted, Most used in prod, Best docs).
-- Display order only: never an input to momentum, Early Signal, Called it or any label.
-- Returns repo ids and totals only; who voted never leaves the database.
create or replace function public.screener_signal_sort(p_kind text, p_like text, p_sector text, p_lang text, p_flagged boolean, p_adult boolean, p_asc boolean, p_limit integer, p_offset integer)
returns table(id bigint, votes integer, total bigint)
language sql stable security definer set search_path = public as $fn$
  with v as (
    select lower(t.full_name) as k, count(*)::integer as c
    from public.repo_votes t
    where t.kind = p_kind and p_kind in ('boost', 'prod', 'docs')
      and t.day > (now() at time zone 'utc')::date - 7
    group by 1
  ),
  f as (
    select r.id, r.momentum, r.stars, coalesce(v.c, 0) as votes
    from public.repos r left join v on v.k = lower(r.full_name)
    where (p_like = '' or r.full_name ilike p_like or r.description ilike p_like)
      and (p_sector = '' or r.sector = p_sector)
      and (p_lang = '' or r.language = p_lang)
      and (p_flagged or r.flagged = false)
      and (p_adult or not public.is_adult_repo(r.full_name, r.description, r.topics))
  )
  select f.id::bigint, f.votes, count(*) over ()
  from f
  order by (case when p_asc then f.votes else -f.votes end), f.momentum desc, f.stars desc, f.id
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$fn$;
revoke execute on function public.screener_signal_sort(text, text, text, text, boolean, boolean, boolean, integer, integer) from public;
grant execute on function public.screener_signal_sort(text, text, text, text, boolean, boolean, boolean, integer, integer) to anon, authenticated, service_role;

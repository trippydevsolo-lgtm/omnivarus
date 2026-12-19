-- Adult-content rule in SQL, mirroring src/lib/adult.ts (ADULT_RE, ADULT_DEFENSIVE, ADULT_TAGS).
-- src/test/builders-filter.test.ts fails when the two drift apart.
create or replace function public.is_adult_repo(full_name text, description text, topics text[])
returns boolean language sql immutable set search_path = public as $fn$
  select full_name ~* $re$(\m(porn\w*|hentai|e-?hentai|exhentai|nsfw|nudity|nude|xxx|rule ?34\w*|onlyfans|xvideos|xhamster|xnxx|erotic\w*|futa(nari)?|deepnude|undress[- ]?ai|sex[- ]?toys?)\M(?![- ]?(filter|block|blocker|blocking|detect|detection|detector|classifier|classification|moderation))|\m((for|pour|para)[- ]adult(e|o)?s|adult[- ](content|videos?|ai|api|sites?)|hot[- ](ai[- ])?(photos?|pics|images?|videos?)|uncensored[- ](for[- ])?(18|adults?))\M|成人)$re$
      or (coalesce(description, '') ~* $re$(\m(porn\w*|hentai|e-?hentai|exhentai|nsfw|nudity|nude|xxx|rule ?34\w*|onlyfans|xvideos|xhamster|xnxx|erotic\w*|futa(nari)?|deepnude|undress[- ]?ai|sex[- ]?toys?)\M(?![- ]?(filter|block|blocker|blocking|detect|detection|detector|classifier|classification|moderation))|\m((for|pour|para)[- ]adult(e|o)?s|adult[- ](content|videos?|ai|api|sites?)|hot[- ](ai[- ])?(photos?|pics|images?|videos?)|uncensored[- ](for[- ])?(18|adults?))\M|成人)$re$ and coalesce(description, '') !~* $re$(block|filter|hosts|parental|safe ?search|moderation|detect|classif)$re$)
      or coalesce(topics, '{}') && array['hentai','e-hentai','exhentai','nsfw','porn','nudity','rule34','hentai-downloader','adult-content','adult-video','adult-ai','adult-api','onlyfans','xxx','uncensored-ai-image-video-generator','hentai2read','ai-futa-generator','ai-futanari-generator','ai-generated-futa','sextoys','undres','undress-ai','desnude-ia','wan-nsfw','nsfw-ai']::text[];
$fn$;
grant execute on function public.is_adult_repo(text, text, text[]) to anon, authenticated, service_role;

-- Repos the public lists show: not flagged by the malware guard and not adult content.
create view public.repos_listed with (security_invoker = on) as
  select * from public.repos_visible r where not public.is_adult_repo(r.full_name, r.description, r.topics);
grant select on public.repos_listed to anon, authenticated, service_role;

create or replace function public.trending_authors(max_rows integer default 50)
returns jsonb language sql stable set search_path = public as $fn$
  SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.momentum DESC), '[]') FROM (
    SELECT owner,
           (array_agg(avatar_url ORDER BY momentum DESC))[1] AS avatar_url,
           count(*) AS repos,
           sum(stars) AS stars,
           round(sum(momentum)::numeric, 1) AS momentum,
           (array_agg(name ORDER BY momentum DESC))[1] AS top_repo,
           (array_agg(sector ORDER BY momentum DESC))[1] AS top_sector
      FROM public.repos_listed GROUP BY owner
     ORDER BY sum(momentum) DESC LIMIT least(greatest(max_rows, 1), 100)
  ) a;
$fn$;

create or replace function public.rising_builders(max_rows integer default 40)
returns jsonb language sql stable set search_path = public as $fn$
  with newest as (
    select distinct on (owner) id, owner, avatar_url, name, sector, stars, stars_per_day, repo_created_at
    from public.repos_listed where not archived and repo_created_at > now() - interval '365 days'
    order by owner, repo_created_at desc
  ),
  hist as (
    select n.id, count(*)::int as older, percentile_cont(0.5) within group (order by r.stars_per_day) as median
    from newest n join public.repos_listed r on r.owner = n.owner and r.id <> n.id and r.repo_created_at < n.repo_created_at and not r.archived
    group by n.id having count(*) >= 2
  )
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select n.owner, n.avatar_url, n.name, n.sector, n.stars, n.stars_per_day as rate, n.repo_created_at, h.older, h.median
    from newest n join hist h on h.id = n.id
    order by n.stars_per_day / greatest(h.median, 0.01) desc
    limit least(greatest(max_rows, 1), 100)
  ) x;
$fn$;

create or replace function public.builder_graph(max_builders integer default 30)
returns jsonb language sql stable set search_path = public as $fn$
  with rb as (
    select x.login, x.repo_id, x.commits, x.followers from public.repo_builders x
    join public.repos_listed v on v.id = x.repo_id where x.commits > 0 or x.is_owner
  ),
  b as (
    select login, count(*)::int as repos, sum(commits)::int as commits, max(followers) as followers
    from rb group by login order by count(*) desc, sum(commits) desc, login limit least(greatest(max_builders, 1), 60)
  ),
  l as (select rb.login, rb.repo_id, rb.commits from rb join b on b.login = rb.login),
  r as (select id, full_name, owner, name, sector, stars from public.repos_listed where id in (select repo_id from l))
  select jsonb_build_object(
    'builders', coalesce((select jsonb_agg(to_jsonb(b)) from b), '[]'::jsonb),
    'repos', coalesce((select jsonb_agg(to_jsonb(r)) from r), '[]'::jsonb),
    'links', coalesce((select jsonb_agg(to_jsonb(l)) from l), '[]'::jsonb));
$fn$;

create or replace function public.builder_profile(who text)
returns jsonb language sql stable set search_path = public as $fn$
  select jsonb_build_object(
    'followers', (select max(followers) from public.repo_builders where lower(login) = lower(who)),
    'contributes', coalesce((
      select jsonb_agg(jsonb_build_object('full_name', r.full_name, 'owner', r.owner, 'name', r.name, 'stars', r.stars, 'sector', r.sector, 'commits', rb.commits) order by rb.commits desc)
      from public.repo_builders rb join public.repos_listed r on r.id = rb.repo_id
      where lower(rb.login) = lower(who) and lower(r.owner) <> lower(who) and rb.commits > 0), '[]'::jsonb),
    'collaborators', coalesce((
      select jsonb_agg(to_jsonb(x)) from (
        select o.login, count(*)::int as shared
        from public.repo_builders me
        join public.repos_listed v on v.id = me.repo_id
        join public.repo_builders o on o.repo_id = me.repo_id and lower(o.login) <> lower(who)
        where lower(me.login) = lower(who)
        group by o.login order by count(*) desc, o.login limit 12) x), '[]'::jsonb),
    'calls', coalesce((
      select jsonb_agg(jsonb_build_object('s', c.stars_at_call, 's7', c.stars_7d, 's30', c.stars_30d))
      from public.calls c join public.repos_listed r on r.id = c.repo_id where lower(r.owner) = lower(who)), '[]'::jsonb));
$fn$;

-- Followers trending: a builder whose every tracked repo is hidden (flagged or adult) is left out.
create or replace function public.follow_totals(max_rows integer default 100)
returns table(login text, follows integer, recent integer)
language sql stable security definer set search_path = public as $fn$
  SELECT min(f.login) AS login,
         count(*)::integer AS follows,
         count(*) FILTER (WHERE f.created_at >= now() - interval '7 days')::integer AS recent
  FROM public.followed_builders f
  WHERE NOT EXISTS (SELECT 1 FROM public.repos r WHERE lower(r.owner) = lower(f.login))
     OR EXISTS (SELECT 1 FROM public.repos_listed r WHERE lower(r.owner) = lower(f.login))
  GROUP BY lower(f.login)
  ORDER BY 3 DESC, 2 DESC, 1
  LIMIT least(greatest(max_rows, 1), 500);
$fn$;

-- Public totals for one Screener page of repos: watch count (signed-in members only) and 7-day
-- community signal counts. Totals only: never user ids, never who watched or voted.
-- Display only: these counts must never feed Early Signal, Calls or Breakout.
create index if not exists watchlist_items_lower_name_idx on public.watchlist_items (lower(full_name));

create or replace function public.repo_public_counts(names text[])
returns table(full_name text, watchers integer, boost integer, prod integer, side integer, docs integer, friction integer)
language sql stable security definer set search_path = public as $fn$
  with n as (
    select distinct on (lower(x)) x as full_name, lower(x) as k
    from unnest(names[1:100]) as x where x is not null
  ),
  w as (
    select lower(i.full_name) as k, count(distinct i.user_id)::integer as c
    from public.watchlist_items i where lower(i.full_name) in (select k from n) group by 1
  ),
  v as (
    select lower(t.full_name) as k,
           (count(*) filter (where t.kind = 'boost'))::integer as boost,
           (count(*) filter (where t.kind = 'prod'))::integer as prod,
           (count(*) filter (where t.kind = 'side'))::integer as side,
           (count(*) filter (where t.kind = 'docs'))::integer as docs,
           (count(*) filter (where t.kind = 'friction'))::integer as friction
    from public.repo_votes t
    where lower(t.full_name) in (select k from n) and t.day > (now() at time zone 'utc')::date - 7
    group by 1
  )
  select n.full_name, coalesce(w.c, 0), coalesce(v.boost, 0), coalesce(v.prod, 0),
         coalesce(v.side, 0), coalesce(v.docs, 0), coalesce(v.friction, 0)
  from n left join w on w.k = n.k left join v on v.k = n.k;
$fn$;
revoke execute on function public.repo_public_counts(text[]) from public;
grant execute on function public.repo_public_counts(text[]) to anon, authenticated, service_role;
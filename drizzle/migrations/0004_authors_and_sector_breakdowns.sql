CREATE INDEX repos_owner_idx ON public.repos (owner);

CREATE FUNCTION public.trending_authors(max_rows integer DEFAULT 50)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.momentum DESC), '[]') FROM (
    SELECT owner,
           (array_agg(avatar_url ORDER BY momentum DESC))[1] AS avatar_url,
           count(*) AS repos,
           sum(stars) AS stars,
           round(sum(momentum)::numeric, 1) AS momentum,
           (array_agg(name ORDER BY momentum DESC))[1] AS top_repo,
           (array_agg(sector ORDER BY momentum DESC))[1] AS top_sector
      FROM repos GROUP BY owner
     ORDER BY sum(momentum) DESC LIMIT least(greatest(max_rows, 1), 100)
  ) a;
$$;

CREATE FUNCTION public.sector_breakdown(sector_name text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'repos', (SELECT count(*) FROM repos WHERE sector = sector_name),
    'stars', (SELECT coalesce(sum(stars), 0) FROM repos WHERE sector = sector_name),
    'forks', (SELECT coalesce(sum(forks), 0) FROM repos WHERE sector = sector_name),
    'avg_momentum', (SELECT coalesce(round(avg(momentum)::numeric, 2), 0) FROM repos WHERE sector = sector_name),
    'fresh', (SELECT count(*) FROM repos WHERE sector = sector_name AND repo_created_at > now() - interval '30 days'),
    'breakouts', (SELECT count(*) FROM repos WHERE sector = sector_name AND momentum >= 25),
    'climbing', (SELECT count(*) FROM repos WHERE sector = sector_name AND momentum >= 5 AND momentum < 25),
    'languages', (SELECT coalesce(jsonb_agg(jsonb_build_object('language', language, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT language, count(*) c FROM repos WHERE sector = sector_name AND language IS NOT NULL
                         GROUP BY language ORDER BY c DESC LIMIT 8) l),
    'licenses', (SELECT coalesce(jsonb_agg(jsonb_build_object('license', license, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT coalesce(license, 'NONE') license, count(*) c FROM repos WHERE sector = sector_name GROUP BY 1) x),
    'topics', (SELECT coalesce(jsonb_agg(jsonb_build_object('topic', t, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT t, count(*) c FROM repos, unnest(topics) t WHERE sector = sector_name
                         GROUP BY t ORDER BY c DESC LIMIT 16) y)
  );
$$;
GRANT EXECUTE ON FUNCTION public.trending_authors(integer), public.sector_breakdown(text) TO anon, authenticated, service_role;
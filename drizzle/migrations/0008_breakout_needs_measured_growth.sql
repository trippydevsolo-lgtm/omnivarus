CREATE OR REPLACE FUNCTION public.sector_breakdown(sector_name text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  WITH s AS (
    SELECT r.*,
           (r.v24h_measured AND r.v24h < 0) AS cooling,
           (3 * CASE WHEN r.v1h_measured THEN r.v1h ELSE 0 END
            + 1.5 * CASE WHEN r.v24h_measured THEN r.v24h ELSE 0 END
            + 0.5 * CASE WHEN r.v7d_measured THEN r.v7d ELSE 0 END) AS measured_momentum
      FROM repos r WHERE r.sector = sector_name
  )
  SELECT jsonb_build_object(
    'repos', (SELECT count(*) FROM s),
    'stars', (SELECT coalesce(sum(stars), 0) FROM s),
    'forks', (SELECT coalesce(sum(forks), 0) FROM s),
    'avg_momentum', (SELECT coalesce(round(avg(momentum)::numeric, 2), 0) FROM s),
    'fresh', (SELECT count(*) FROM s WHERE repo_created_at > now() - interval '30 days'),
    'breakouts', (SELECT count(*) FROM s WHERE NOT cooling AND measured_momentum >= 25),
    'climbing', (SELECT count(*) FROM s WHERE NOT cooling AND measured_momentum < 25 AND momentum >= 5),
    'languages', (SELECT coalesce(jsonb_agg(jsonb_build_object('language', language, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT language, count(*) c FROM s WHERE language IS NOT NULL
                         GROUP BY language ORDER BY c DESC LIMIT 8) l),
    'licenses', (SELECT coalesce(jsonb_agg(jsonb_build_object('license', license, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT coalesce(license, 'NONE') license, count(*) c FROM s GROUP BY 1) x),
    'topics', (SELECT coalesce(jsonb_agg(jsonb_build_object('topic', t, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT t, count(*) c FROM s, unnest(s.topics) t
                         GROUP BY t ORDER BY c DESC LIMIT 16) y)
  );
$$;
CREATE TABLE public.repos (
  id bigint PRIMARY KEY,
  full_name text NOT NULL UNIQUE,
  owner text NOT NULL,
  name text NOT NULL,
  avatar_url text,
  description text,
  homepage text,
  language text,
  topics text[] NOT NULL DEFAULT '{}',
  license text,
  sector text NOT NULL DEFAULT 'Uncatalogued',
  stars integer NOT NULL DEFAULT 0,
  forks integer NOT NULL DEFAULT 0,
  open_issues integer NOT NULL DEFAULT 0,
  archived boolean NOT NULL DEFAULT false,
  repo_created_at timestamptz NOT NULL,
  pushed_at timestamptz,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  v1h double precision NOT NULL DEFAULT 0,
  v24h double precision NOT NULL DEFAULT 0,
  v7d double precision NOT NULL DEFAULT 0,
  v1h_measured boolean NOT NULL DEFAULT false,
  v24h_measured boolean NOT NULL DEFAULT false,
  v7d_measured boolean NOT NULL DEFAULT false,
  gain_24h integer,
  momentum double precision NOT NULL DEFAULT 0,
  stars_per_day double precision NOT NULL DEFAULT 0,
  details jsonb,
  details_fetched_at timestamptz
);
CREATE INDEX repos_momentum_idx ON public.repos (momentum DESC);
CREATE INDEX repos_stars_idx ON public.repos (stars DESC);
CREATE INDEX repos_sector_idx ON public.repos (sector, momentum DESC);
CREATE INDEX repos_language_idx ON public.repos (language);
CREATE INDEX repos_created_idx ON public.repos (repo_created_at DESC);
CREATE INDEX repos_lower_name_idx ON public.repos (lower(full_name));

CREATE TABLE public.repo_snapshots (
  repo_id bigint NOT NULL REFERENCES public.repos(id) ON DELETE CASCADE,
  taken_at timestamptz NOT NULL DEFAULT now(),
  stars integer NOT NULL,
  forks integer NOT NULL,
  PRIMARY KEY (repo_id, taken_at)
);

CREATE TABLE public.radar_state (
  id integer PRIMARY KEY,
  refreshed_at timestamptz,
  lease_until timestamptz NOT NULL DEFAULT 'epoch',
  step integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'idle',
  github_calls bigint NOT NULL DEFAULT 0
);
INSERT INTO public.radar_state (id) VALUES (1);

GRANT SELECT ON public.repos, public.repo_snapshots, public.radar_state TO anon, authenticated;
GRANT ALL ON public.repos, public.repo_snapshots, public.radar_state TO service_role;
ALTER TABLE public.repos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repo_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.radar_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read repos" ON public.repos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read snapshots" ON public.repo_snapshots FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can read radar state" ON public.radar_state FOR SELECT TO anon, authenticated USING (true);

-- Claim the refresh lease; returns the step to run, or NULL when fresh or already running.
CREATE FUNCTION public.claim_refresh(min_age_seconds integer)
RETURNS integer LANGUAGE sql SET search_path = public AS $$
  UPDATE public.radar_state
     SET lease_until = now() + interval '90 seconds', status = 'sweeping'
   WHERE id = 1 AND lease_until < now()
     AND (refreshed_at IS NULL OR refreshed_at < now() - make_interval(secs => min_age_seconds))
  RETURNING step;
$$;

CREATE FUNCTION public.finish_refresh(ok boolean, calls integer)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  UPDATE public.radar_state
     SET lease_until = 'epoch',
         refreshed_at = CASE WHEN ok THEN now() ELSE refreshed_at END,
         step = CASE WHEN ok THEN step + 1 ELSE step END,
         status = CASE WHEN ok THEN 'live' ELSE 'lagging' END,
         github_calls = github_calls + calls
   WHERE id = 1;
$$;

-- Upsert repositories, record a snapshot (at most one per 10 minutes) and recompute their signals.
CREATE FUNCTION public.ingest_repos(payload jsonb)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n integer;
BEGIN
  CREATE TEMP TABLE _in ON COMMIT DROP AS
  SELECT DISTINCT ON (id) * FROM jsonb_to_recordset(payload) AS x(
    id bigint, full_name text, owner text, name text, avatar_url text, description text, homepage text,
    language text, topics text[], license text, sector text, stars integer, forks integer,
    open_issues integer, archived boolean, repo_created_at timestamptz, pushed_at timestamptz);

  DELETE FROM public.repos r USING _in i WHERE r.full_name = i.full_name AND r.id <> i.id;

  INSERT INTO public.repos AS r (id, full_name, owner, name, avatar_url, description, homepage, language, topics,
    license, sector, stars, forks, open_issues, archived, repo_created_at, pushed_at, fetched_at)
  SELECT id, full_name, owner, name, avatar_url, description, homepage, language, coalesce(topics, '{}'),
    license, coalesce(sector, 'Uncatalogued'), stars, forks, open_issues, coalesce(archived, false),
    repo_created_at, pushed_at, now() FROM _in
  ON CONFLICT (id) DO UPDATE SET full_name = excluded.full_name, owner = excluded.owner, name = excluded.name,
    avatar_url = excluded.avatar_url, description = excluded.description, homepage = excluded.homepage,
    language = excluded.language, topics = excluded.topics, license = excluded.license,
    sector = CASE WHEN r.sector = 'Uncatalogued' THEN excluded.sector ELSE r.sector END,
    stars = excluded.stars, forks = excluded.forks, open_issues = excluded.open_issues,
    archived = excluded.archived, repo_created_at = excluded.repo_created_at, pushed_at = excluded.pushed_at,
    fetched_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;

  INSERT INTO public.repo_snapshots (repo_id, stars, forks)
  SELECT i.id, i.stars, i.forks FROM _in i
   WHERE NOT EXISTS (SELECT 1 FROM public.repo_snapshots s
                      WHERE s.repo_id = i.id AND s.taken_at > now() - interval '10 minutes');

  UPDATE public.repos r SET
    v1h = c.v1h, v24h = c.v24h, v7d = c.v7d,
    v1h_measured = c.m1, v24h_measured = c.m24, v7d_measured = c.m7,
    gain_24h = c.gain_24h, stars_per_day = c.spd,
    momentum = 3 * c.v1h + 1.5 * c.v24h + 0.5 * c.v7d
  FROM (
    SELECT i.id,
      coalesce((i.stars - b1.stars) * 100.0 / nullif(b1.stars, 0), 100.0 * 1 / a.age_h) AS v1h,
      coalesce((i.stars - b24.stars) * 100.0 / nullif(b24.stars, 0), 100.0 * 24 / a.age_h) AS v24h,
      coalesce((i.stars - b7.stars) * 100.0 / nullif(b7.stars, 0), 100.0 * 168 / a.age_h) AS v7d,
      b1.stars > 0 AS m1, b24.stars > 0 AS m24, b7.stars > 0 AS m7,
      i.stars - b24.stars AS gain_24h,
      i.stars / (a.age_h / 24.0) AS spd
    FROM _in i
    CROSS JOIN LATERAL (SELECT greatest(extract(epoch FROM now() - i.repo_created_at) / 3600.0, 168) AS age_h) a
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '1 hour' ORDER BY taken_at DESC LIMIT 1) b1 ON true
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '24 hours' ORDER BY taken_at DESC LIMIT 1) b24 ON true
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '7 days' ORDER BY taken_at DESC LIMIT 1) b7 ON true
  ) c WHERE r.id = c.id;

  DELETE FROM public.repo_snapshots WHERE taken_at < now() - interval '30 days';
  RETURN n;
END $$;

REVOKE EXECUTE ON FUNCTION public.claim_refresh(integer), public.finish_refresh(boolean, integer), public.ingest_repos(jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_refresh(integer), public.finish_refresh(boolean, integer), public.ingest_repos(jsonb) TO service_role;

-- Aggregate numbers for the home page, computed by the database.
CREATE FUNCTION public.radar_overview()
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'repos', (SELECT count(*) FROM repos),
    'stars', (SELECT coalesce(sum(stars), 0) FROM repos),
    'measured', (SELECT count(*) FROM repos WHERE v24h_measured),
    'fresh', (SELECT count(*) FROM repos WHERE repo_created_at > now() - interval '30 days'),
    'sectors', (SELECT coalesce(jsonb_agg(jsonb_build_object('sector', sector, 'count', c, 'momentum', m) ORDER BY c DESC), '[]')
                  FROM (SELECT sector, count(*) c, round(avg(momentum)::numeric, 2) m FROM repos GROUP BY sector) s),
    'languages', (SELECT coalesce(jsonb_agg(jsonb_build_object('language', language, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT language, count(*) c FROM repos WHERE language IS NOT NULL GROUP BY language ORDER BY c DESC LIMIT 12) l),
    'licenses', (SELECT coalesce(jsonb_agg(jsonb_build_object('license', license, 'count', c) ORDER BY c DESC), '[]')
                  FROM (SELECT coalesce(license, 'NONE') license, count(*) c FROM repos GROUP BY 1) x),
    'state', (SELECT jsonb_build_object('refreshed_at', refreshed_at, 'status', status, 'step', step, 'github_calls', github_calls)
                FROM radar_state WHERE id = 1)
  );
$$;
GRANT EXECUTE ON FUNCTION public.radar_overview() TO anon, authenticated, service_role;
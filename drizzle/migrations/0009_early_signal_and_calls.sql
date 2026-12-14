ALTER TABLE public.repos
  ADD COLUMN early_score smallint,
  ADD COLUMN early_prev smallint,
  ADD COLUMN early_days real NOT NULL DEFAULT 0,
  ADD COLUMN early_conf smallint,
  ADD COLUMN early_parts jsonb,
  ADD COLUMN early_at timestamptz,
  ADD COLUMN ext jsonb,
  ADD COLUMN ext_at timestamptz,
  ADD COLUMN found_by text NOT NULL DEFAULT 'sector';
CREATE INDEX repos_early_idx ON public.repos (early_score DESC NULLS LAST);
CREATE INDEX repos_found_by_idx ON public.repos (found_by, repo_created_at DESC);

CREATE TABLE public.calls (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  repo_id bigint NOT NULL,
  full_name text NOT NULL,
  called_at timestamptz NOT NULL DEFAULT now(),
  score smallint NOT NULL,
  confidence smallint NOT NULL,
  stars_at_call integer NOT NULL,
  forks_at_call integer NOT NULL,
  reasons jsonb,
  stars_7d integer,
  checked_7d_at timestamptz,
  stars_30d integer,
  checked_30d_at timestamptz
);
CREATE INDEX calls_repo_idx ON public.calls (repo_id, called_at DESC);
CREATE INDEX calls_called_at_idx ON public.calls (called_at DESC);
GRANT SELECT ON public.calls TO anon, authenticated;
GRANT ALL ON public.calls TO service_role;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read calls" ON public.calls FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.early_history (
  repo_id bigint NOT NULL REFERENCES public.repos(id) ON DELETE CASCADE,
  day date NOT NULL,
  score smallint NOT NULL,
  PRIMARY KEY (repo_id, day)
);
GRANT SELECT ON public.early_history TO anon, authenticated;
GRANT ALL ON public.early_history TO service_role;
ALTER TABLE public.early_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read score history" ON public.early_history FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.job_state (
  name text PRIMARY KEY,
  last_run_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.job_state TO service_role;
ALTER TABLE public.job_state ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.claim_job(job text, min_gap_seconds integer) RETURNS boolean
LANGUAGE sql SET search_path = public AS $$
  WITH u AS (
    INSERT INTO public.job_state (name, last_run_at) VALUES (job, now())
    ON CONFLICT (name) DO UPDATE SET last_run_at = now()
      WHERE public.job_state.last_run_at < now() - make_interval(secs => min_gap_seconds)
    RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM u);
$$;

-- Everything the Early Signal formula needs for every repo, in one read.
CREATE FUNCTION public.early_inputs() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'stars', r.stars, 'forks', r.forks, 'pushed_at', r.pushed_at, 'created_at', r.repo_created_at,
    'days', coalesce(extract(epoch FROM now() - f.first_at) / 86400.0, 0),
    's1', b1.stars, 'f1', b1.forks, 's7', b7.stars, 'f7', b7.forks,
    'c7', (r.details -> 'commits' ->> 'in7d')::integer, 'ext', r.ext)), '[]'::jsonb)
  FROM public.repos r
  LEFT JOIN LATERAL (SELECT min(taken_at) AS first_at FROM public.repo_snapshots s WHERE s.repo_id = r.id) f ON true
  LEFT JOIN LATERAL (SELECT stars, forks FROM public.repo_snapshots s WHERE s.repo_id = r.id
      AND s.taken_at <= now() - interval '24 hours' ORDER BY taken_at DESC LIMIT 1) b1 ON true
  LEFT JOIN LATERAL (SELECT stars, forks FROM public.repo_snapshots s WHERE s.repo_id = r.id
      AND s.taken_at <= now() - interval '7 days' ORDER BY taken_at DESC LIMIT 1) b7 ON true
  WHERE NOT r.archived;
$$;

-- Stores computed scores, keeps a daily history, logs new calls and fills in 7- and 30-day outcomes.
CREATE FUNCTION public.store_early(payload jsonb, threshold integer, min_conf integer) RETURNS jsonb
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n integer; made integer;
BEGIN
  CREATE TEMP TABLE _early ON COMMIT DROP AS
  SELECT DISTINCT ON (id) * FROM jsonb_to_recordset(payload) AS x(id bigint, score smallint, conf smallint, days real, parts jsonb);

  INSERT INTO public.early_history (repo_id, day, score)
  SELECT i.id, current_date, i.score FROM _early i JOIN public.repos r ON r.id = i.id
  ON CONFLICT (repo_id, day) DO UPDATE SET score = excluded.score;

  UPDATE public.repos r SET early_score = i.score, early_conf = i.conf, early_days = i.days,
    early_parts = i.parts, early_at = now(),
    early_prev = (SELECT h.score FROM public.early_history h
                   WHERE h.repo_id = r.id AND h.day < current_date ORDER BY h.day DESC LIMIT 1)
  FROM _early i WHERE r.id = i.id;
  GET DIAGNOSTICS n = ROW_COUNT;

  INSERT INTO public.calls (repo_id, full_name, score, confidence, stars_at_call, forks_at_call, reasons)
  SELECT r.id, r.full_name, r.early_score, r.early_conf, r.stars, r.forks, r.early_parts
  FROM public.repos r JOIN _early i ON i.id = r.id
  WHERE r.early_score >= threshold AND r.early_conf >= min_conf AND r.early_days >= 7 AND NOT r.archived
    AND NOT EXISTS (SELECT 1 FROM public.calls c WHERE c.repo_id = r.id AND c.called_at > now() - interval '30 days');
  GET DIAGNOSTICS made = ROW_COUNT;

  UPDATE public.calls c SET stars_7d = r.stars, checked_7d_at = now() FROM public.repos r
   WHERE r.id = c.repo_id AND c.stars_7d IS NULL AND c.called_at <= now() - interval '7 days';
  UPDATE public.calls c SET stars_30d = r.stars, checked_30d_at = now() FROM public.repos r
   WHERE r.id = c.repo_id AND c.stars_30d IS NULL AND c.called_at <= now() - interval '30 days';

  DELETE FROM public.early_history WHERE day < current_date - 45;
  RETURN jsonb_build_object('updated', n, 'calls', made);
END $$;

-- Records fresh star and fork counts for repos already tracked, reusing the normal ingest (snapshot + velocity).
CREATE FUNCTION public.ingest_counts(payload jsonb) RETURNS integer
LANGUAGE sql SET search_path = public AS $$
  SELECT public.ingest_repos(coalesce(jsonb_agg(
    (to_jsonb(r) - 'details' - 'early_parts' - 'ext') || jsonb_build_object(
      'stars', p.stars, 'forks', p.forks,
      'pushed_at', coalesce(p.pushed_at, r.pushed_at), 'archived', coalesce(p.archived, r.archived))), '[]'::jsonb))
  FROM jsonb_to_recordset(payload) AS p(id bigint, stars integer, forks integer, pushed_at timestamptz, archived boolean)
  JOIN public.repos r ON r.id = p.id;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_job(text, integer), public.early_inputs(), public.store_early(jsonb, integer, integer), public.ingest_counts(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_job(text, integer), public.early_inputs(), public.store_early(jsonb, integer, integer), public.ingest_counts(jsonb) TO service_role;
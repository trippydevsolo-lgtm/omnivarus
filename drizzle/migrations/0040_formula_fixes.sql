-- 0038: formula fixes (approved picks by Trippy 24 Dec 2026 01:13 SAST, card formula-fixes-0038).
-- Apply AFTER 0035 (grade at mark), 0036 (measured-only momentum) and 0037. DB only, no publish.
-- 1) Momentum: each measured window adds at most +100% (doubling). Stored v1h/v24h/v7d keep the real value.
-- 2) Windows: the 1h baseline now accepts a reading 55 min old (hourly readings land a second apart, so
--    '1 hour' was skipping to the 2-hour-old reading on ~549 repos); 24h accepts 23h30, 7d accepts 6d23h.
--    A baseline older than 3h / 30h / 8d no longer counts as measured (shown as an estimate, adds 0).
-- 3) Calls on repos gone at the mark: graded as a miss with repo_gone_at set; stars stay NULL.
-- Builders 'Top 3 measured repos' is a code change (src/lib/builders.ts), not in this file.

ALTER TABLE public.calls ADD COLUMN IF NOT EXISTS repo_gone_at timestamptz;

CREATE OR REPLACE FUNCTION public.ingest_repos(payload jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
    momentum = 3 * CASE WHEN c.m1 THEN least(c.v1h, 100) ELSE 0 END
             + 1.5 * CASE WHEN c.m24 THEN least(c.v24h, 100) ELSE 0 END
             + 0.5 * CASE WHEN c.m7 THEN least(c.v7d, 100) ELSE 0 END
  FROM (
    SELECT i.id,
      coalesce((i.stars - b1.stars) * 100.0 / nullif(b1.stars, 0), 100.0 * 1 / a.age_h) AS v1h,
      coalesce((i.stars - b24.stars) * 100.0 / nullif(b24.stars, 0), 100.0 * 24 / a.age_h) AS v24h,
      coalesce((i.stars - b7.stars) * 100.0 / nullif(b7.stars, 0), 100.0 * 168 / a.age_h) AS v7d,
      coalesce(b1.stars > 0, false) AS m1, coalesce(b24.stars > 0, false) AS m24, coalesce(b7.stars > 0, false) AS m7,
      i.stars - b24.stars AS gain_24h,
      i.stars / (a.age_h / 24.0) AS spd
    FROM _in i
    CROSS JOIN LATERAL (SELECT greatest(extract(epoch FROM now() - i.repo_created_at) / 3600.0, 168) AS age_h) a
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '55 minutes'
        AND s.taken_at >= now() - interval '3 hours' ORDER BY taken_at DESC LIMIT 1) b1 ON true
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '23 hours 30 minutes'
        AND s.taken_at >= now() - interval '30 hours' ORDER BY taken_at DESC LIMIT 1) b24 ON true
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '6 days 23 hours'
        AND s.taken_at >= now() - interval '8 days' ORDER BY taken_at DESC LIMIT 1) b7 ON true
  ) c WHERE r.id = c.id;

  DELETE FROM public.repo_snapshots WHERE taken_at < now() - interval '30 days';
  RETURN n;
END $function$;

CREATE OR REPLACE FUNCTION public.store_early(payload jsonb, threshold integer, min_conf integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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

  UPDATE public.calls c
     SET stars_7d = COALESCE(s.stars, r.stars),
         checked_7d_at = COALESCE(s.taken_at, now())
    FROM public.repos r
    LEFT JOIN LATERAL (
      SELECT rs.stars, rs.taken_at FROM public.repo_snapshots rs
       WHERE rs.repo_id = r.id
         AND rs.taken_at <= c.called_at + interval '7 days'
         AND rs.taken_at >  c.called_at + interval '7 days' - interval '3 hours'
       ORDER BY rs.taken_at DESC LIMIT 1
    ) s ON true
   WHERE r.id = c.repo_id AND c.stars_7d IS NULL AND c.called_at <= now() - interval '7 days';

  UPDATE public.calls c
     SET stars_30d = COALESCE(s.stars, r.stars),
         checked_30d_at = COALESCE(s.taken_at, now())
    FROM public.repos r
    LEFT JOIN LATERAL (
      SELECT rs.stars, rs.taken_at FROM public.repo_snapshots rs
       WHERE rs.repo_id = r.id
         AND rs.taken_at <= c.called_at + interval '30 days'
         AND rs.taken_at >  c.called_at + interval '30 days' - interval '3 hours'
       ORDER BY rs.taken_at DESC LIMIT 1
    ) s ON true
   WHERE r.id = c.repo_id AND c.stars_30d IS NULL AND c.called_at <= now() - interval '30 days';

  -- 0038: a Call whose repo is gone from the repos table at its mark is graded a miss, labelled 'Repo gone'.
  -- Stars stay NULL (no invented reading); checked_*_at = the mark; repo_gone_at = when we saw it gone.
  UPDATE public.calls c
     SET checked_7d_at = c.called_at + interval '7 days',
         repo_gone_at = COALESCE(c.repo_gone_at, now())
   WHERE c.stars_7d IS NULL AND c.checked_7d_at IS NULL AND c.called_at <= now() - interval '7 days'
     AND NOT EXISTS (SELECT 1 FROM public.repos r WHERE r.id = c.repo_id);

  UPDATE public.calls c
     SET checked_30d_at = c.called_at + interval '30 days',
         repo_gone_at = COALESCE(c.repo_gone_at, now())
   WHERE c.stars_30d IS NULL AND c.checked_30d_at IS NULL AND c.called_at <= now() - interval '30 days'
     AND NOT EXISTS (SELECT 1 FROM public.repos r WHERE r.id = c.repo_id);

  DELETE FROM public.early_history WHERE day < current_date - 45;
  RETURN jsonb_build_object('updated', n, 'calls', made);
END $function$;

-- One-off: apply the cap to stored momentum now (grace/freshness apply on each repo's next refresh).
UPDATE public.repos SET momentum =
    3 * CASE WHEN v1h_measured THEN least(v1h, 100) ELSE 0 END
  + 1.5 * CASE WHEN v24h_measured THEN least(v24h, 100) ELSE 0 END
  + 0.5 * CASE WHEN v7d_measured THEN least(v7d, 100) ELSE 0 END
WHERE momentum IS NOT NULL;

-- Verify after:
--  select max(momentum) from repos;                       -- <= 500, openhackai/OpenHack ~76 (was 546.7)
--  select count(*) from calls where repo_gone_at is not null;  -- 0 today (all 3 Calls' repos present)
--  select column_name from information_schema.columns where table_name='calls' and column_name='repo_gone_at';
--  After next hourly run: anomalyco/blood v1h ~2.0 (was 4.1, from the 2-hour-old reading).
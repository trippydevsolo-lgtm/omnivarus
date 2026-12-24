-- 0036: momentum counts measured windows only (approved by Trippy 23 Dec 2026 22:57 UTC, card "Measured only").
-- Windows that are still age estimates (no baseline snapshot, or a 0-star baseline) keep their v1h/v24h/v7d
-- values for display (shown with ≈) but add 0 to momentum. Only the momentum line of ingest_repos changes.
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
    momentum = 3 * CASE WHEN c.m1 THEN c.v1h ELSE 0 END
             + 1.5 * CASE WHEN c.m24 THEN c.v24h ELSE 0 END
             + 0.5 * CASE WHEN c.m7 THEN c.v7d ELSE 0 END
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
        AND s.taken_at <= now() - interval '1 hour' ORDER BY taken_at DESC LIMIT 1) b1 ON true
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '24 hours' ORDER BY taken_at DESC LIMIT 1) b24 ON true
    LEFT JOIN LATERAL (SELECT stars FROM public.repo_snapshots s WHERE s.repo_id = i.id
        AND s.taken_at <= now() - interval '7 days' ORDER BY taken_at DESC LIMIT 1) b7 ON true
  ) c WHERE r.id = c.id;

  DELETE FROM public.repo_snapshots WHERE taken_at < now() - interval '30 days';
  RETURN n;
END $function$;

-- One-off: recompute stored momentum for every row from its stored windows, same rule.
UPDATE public.repos SET momentum =
    3 * CASE WHEN v1h_measured THEN v1h ELSE 0 END
  + 1.5 * CASE WHEN v24h_measured THEN v24h ELSE 0 END
  + 0.5 * CASE WHEN v7d_measured THEN v7d ELSE 0 END
WHERE momentum IS NOT NULL;
-- Verify: 227 unflagged rows change (read 23 Dec 22:59 UTC); 47 drop below 50;
-- trippydevsolo-lgtm/omnivarus goes from 73.2 to 0; no row with all windows measured changes.
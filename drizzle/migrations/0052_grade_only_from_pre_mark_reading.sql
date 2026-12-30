-- 0052: a Call's grade only ever uses a reading taken at or before its mark.
-- Before, when no reading fell in the 3 hours before the mark, the grade used the repo's current
-- stored count, which is a reading from after the mark. Now it takes the last reading in the 24 hours
-- before the mark, and with none at all the Call stays ungraded (no grade is made up). The grade
-- step also reads each Call's stars in the 15 minutes before its mark, so a reading is normally
-- minutes old. Gone repos are still graded a miss, marked Repo gone, as in 0038.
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
     SET (stars_7d, checked_7d_at) = (
       SELECT rs.stars, rs.taken_at FROM public.repo_snapshots rs
        WHERE rs.repo_id = c.repo_id
          AND rs.taken_at <= c.called_at + interval '7 days'
          AND rs.taken_at >  c.called_at + interval '7 days' - interval '24 hours'
        ORDER BY rs.taken_at DESC LIMIT 1)
   WHERE c.stars_7d IS NULL AND c.checked_7d_at IS NULL AND c.called_at <= now() - interval '7 days'
     AND EXISTS (SELECT 1 FROM public.repos r WHERE r.id = c.repo_id)
     AND EXISTS (SELECT 1 FROM public.repo_snapshots rs
                  WHERE rs.repo_id = c.repo_id
                    AND rs.taken_at <= c.called_at + interval '7 days'
                    AND rs.taken_at >  c.called_at + interval '7 days' - interval '24 hours');

  UPDATE public.calls c
     SET (stars_30d, checked_30d_at) = (
       SELECT rs.stars, rs.taken_at FROM public.repo_snapshots rs
        WHERE rs.repo_id = c.repo_id
          AND rs.taken_at <= c.called_at + interval '30 days'
          AND rs.taken_at >  c.called_at + interval '30 days' - interval '24 hours'
        ORDER BY rs.taken_at DESC LIMIT 1)
   WHERE c.stars_30d IS NULL AND c.checked_30d_at IS NULL AND c.called_at <= now() - interval '30 days'
     AND EXISTS (SELECT 1 FROM public.repos r WHERE r.id = c.repo_id)
     AND EXISTS (SELECT 1 FROM public.repo_snapshots rs
                  WHERE rs.repo_id = c.repo_id
                    AND rs.taken_at <= c.called_at + interval '30 days'
                    AND rs.taken_at >  c.called_at + interval '30 days' - interval '24 hours');

  -- 0038: a Call whose repo is gone from the repos table at its mark is graded a miss, labelled 'Repo gone'.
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

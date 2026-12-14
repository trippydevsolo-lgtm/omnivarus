ALTER TABLE public.radar_state ADD COLUMN attempted_at timestamptz NOT NULL DEFAULT 'epoch';

CREATE OR REPLACE FUNCTION public.claim_refresh(min_age_seconds integer)
RETURNS integer LANGUAGE sql SET search_path = public AS $$
  UPDATE public.radar_state
     SET lease_until = now() + interval '90 seconds', status = 'sweeping', attempted_at = now()
   WHERE id = 1 AND lease_until < now()
     AND attempted_at < now() - make_interval(secs => least(min_age_seconds, 60))
     AND (refreshed_at IS NULL OR refreshed_at < now() - make_interval(secs => min_age_seconds))
  RETURNING step;
$$;
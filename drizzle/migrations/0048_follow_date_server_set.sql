-- A member's follow is dated by the database, so a backdated or future date can't skew the public 7-day follow totals.
CREATE OR REPLACE FUNCTION public.stamp_follow()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.stamp_follow() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS followed_builders_stamp ON public.followed_builders;
CREATE TRIGGER followed_builders_stamp
  BEFORE INSERT ON public.followed_builders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_follow();
CREATE TABLE public.repo_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 3 AND 210),
  kind text NOT NULL CHECK (kind IN ('boost','prod','side','docs','friction')),
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, full_name, kind, day)
);
CREATE INDEX repo_votes_repo_idx ON public.repo_votes (full_name, day);

GRANT SELECT, INSERT, DELETE ON public.repo_votes TO authenticated;
GRANT ALL ON public.repo_votes TO service_role;
ALTER TABLE public.repo_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own votes" ON public.repo_votes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Members vote as themselves" ON public.repo_votes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Members remove own votes" ON public.repo_votes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE FUNCTION public.stamp_repo_vote() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.day := (now() AT TIME ZONE 'utc')::date;
  NEW.created_at := now();
  IF (SELECT count(*) FROM public.repo_votes v WHERE v.user_id = NEW.user_id AND v.day = NEW.day) >= 10 THEN
    RAISE EXCEPTION 'Daily vote cap reached' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.stamp_repo_vote() FROM public, anon, authenticated;
CREATE TRIGGER repo_votes_stamp BEFORE INSERT ON public.repo_votes
  FOR EACH ROW EXECUTE FUNCTION public.stamp_repo_vote();

-- Public 7-day totals only; individual votes stay private.
CREATE FUNCTION public.repo_vote_counts(repo text)
RETURNS TABLE (kind text, votes bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT v.kind, count(*) FROM public.repo_votes v
   WHERE lower(v.full_name) = lower(repo) AND v.day > (now() AT TIME ZONE 'utc')::date - 7
   GROUP BY v.kind;
$$;
CREATE INDEX repo_votes_lower_idx ON public.repo_votes (lower(full_name), day);
REVOKE EXECUTE ON FUNCTION public.repo_vote_counts(text) FROM public;
GRANT EXECUTE ON FUNCTION public.repo_vote_counts(text) TO anon, authenticated, service_role;
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room text NOT NULL CHECK (room ~ '^(repo|sector):.{1,210}$'),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  author_name text NOT NULL DEFAULT 'Member',
  author_avatar text,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_room_idx ON public.messages (room, created_at DESC);
CREATE INDEX messages_recent_idx ON public.messages (created_at DESC);
CREATE INDEX messages_user_idx ON public.messages (user_id);

GRANT SELECT ON public.messages TO anon, authenticated;
GRANT INSERT, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read messages" ON public.messages FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Members post as themselves" ON public.messages FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Members delete own messages" ON public.messages FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- The author shown on a post always comes from the signed-in account, never from the request.
CREATE FUNCTION public.stamp_message_author() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE meta jsonb := coalesce(auth.jwt() -> 'user_metadata', '{}'::jsonb);
BEGIN
  NEW.user_id := auth.uid();
  NEW.created_at := now();
  NEW.body := btrim(NEW.body);
  NEW.author_name := left(coalesce(nullif(meta ->> 'full_name', ''), nullif(meta ->> 'name', ''),
                                   nullif(meta ->> 'user_name', ''), split_part(coalesce(auth.jwt() ->> 'email', 'Member'), '@', 1)), 60);
  NEW.author_avatar := left(coalesce(meta ->> 'avatar_url', meta ->> 'picture'), 500);
  RETURN NEW;
END $$;
CREATE TRIGGER messages_stamp_author BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.stamp_message_author();

CREATE TABLE public.pq_scans (
  repo_id bigint PRIMARY KEY REFERENCES public.repos(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  score integer,
  result jsonb NOT NULL,
  scanned_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pq_scans_recent_idx ON public.pq_scans (scanned_at DESC);
GRANT SELECT ON public.pq_scans TO anon, authenticated;
GRANT ALL ON public.pq_scans TO service_role;
ALTER TABLE public.pq_scans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read scans" ON public.pq_scans FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.scan_state (
  id integer PRIMARY KEY,
  last_scan_at timestamptz NOT NULL DEFAULT 'epoch'
);
INSERT INTO public.scan_state (id) VALUES (1);
GRANT ALL ON public.scan_state TO service_role;
ALTER TABLE public.scan_state ENABLE ROW LEVEL SECURITY;

-- One scan at a time across the whole app; returns true when the caller may scan now.
CREATE FUNCTION public.claim_scan(min_gap_seconds integer)
RETURNS boolean LANGUAGE sql SET search_path = public AS $$
  WITH u AS (
    UPDATE public.scan_state SET last_scan_at = now()
     WHERE id = 1 AND last_scan_at < now() - make_interval(secs => min_gap_seconds)
    RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM u);
$$;
REVOKE EXECUTE ON FUNCTION public.claim_scan(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_scan(integer) TO service_role;
REVOKE EXECUTE ON FUNCTION public.stamp_message_author() FROM public, anon;
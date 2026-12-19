-- Discussion posts: the author's name and picture come only from the sign-in provider's identity
-- record (auth.identities), which members cannot edit, never from editable user_metadata and never
-- from the email address. Members without a provider name show as "Member" plus a short code made
-- from their account id. Pictures are kept only from Google's and GitHub's image hosts.
-- Posting is capped at 5 posts a minute and 30 a day per member.
CREATE INDEX IF NOT EXISTS messages_user_recent_idx ON public.messages (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.stamp_message_author() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  uid uuid := auth.uid();
  ident jsonb;
  nm text;
  pic text;
  recent_minute integer;
  recent_day integer;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to post.' USING ERRCODE = '42501';
  END IF;

  SELECT count(*) FILTER (WHERE created_at > now() - interval '1 minute'), count(*)
    INTO recent_minute, recent_day
    FROM public.messages
   WHERE user_id = uid AND created_at > now() - interval '24 hours';
  IF recent_minute >= 5 THEN
    RAISE EXCEPTION 'post_rate_minute' USING ERRCODE = 'P0001', HINT = 'You can post 5 times a minute.';
  END IF;
  IF recent_day >= 30 THEN
    RAISE EXCEPTION 'post_rate_day' USING ERRCODE = 'P0001', HINT = 'You can post 30 times a day.';
  END IF;

  SELECT i.identity_data INTO ident
    FROM auth.identities i
   WHERE i.user_id = uid
   ORDER BY (i.provider = 'google') DESC, i.created_at ASC
   LIMIT 1;
  ident := coalesce(ident, '{}'::jsonb);

  nm := btrim(regexp_replace(coalesce(nullif(btrim(ident ->> 'full_name'), ''), nullif(btrim(ident ->> 'name'), ''), ''), '[[:cntrl:]]', '', 'g'));
  IF nm = '' OR position('@' IN nm) > 0 THEN
    nm := 'Member ' || left(replace(uid::text, '-', ''), 4);
  END IF;

  pic := coalesce(ident ->> 'avatar_url', ident ->> 'picture');
  IF pic IS NULL OR pic !~ '^https://(lh[0-9]+\.googleusercontent\.com|avatars\.githubusercontent\.com)/' THEN
    pic := NULL;
  END IF;

  NEW.user_id := uid;
  NEW.created_at := now();
  NEW.body := btrim(NEW.body);
  NEW.author_name := left(nm, 60);
  NEW.author_avatar := left(pic, 500);
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.stamp_message_author() FROM public, anon, authenticated;

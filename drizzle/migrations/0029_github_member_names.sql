-- GitHub names in discussions (migration 0029). GitHub sign-in runs through WorkOS, whose identity
-- record carries no name. The server reads the name from WorkOS userinfo after a GitHub sign-in and
-- stores it here. Only the service role can read or write this table: members cannot edit it.
CREATE TABLE public.member_names (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  provider text NOT NULL DEFAULT 'custom:app-oidc',
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
REVOKE ALL ON public.member_names FROM public, anon, authenticated;
GRANT ALL ON public.member_names TO service_role;
ALTER TABLE public.member_names ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.member_names IS 'Display names fetched server-side from the sign-in provider (WorkOS userinfo). Service role only; no policies on purpose.';

-- Same as migration 0023, plus: when the provider identity has no name, fall back to member_names.
-- Google keeps priority; pictures are unchanged (WorkOS passes none).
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
    -- No usable provider name: use the name the server fetched from WorkOS after a GitHub sign-in.
    SELECT btrim(regexp_replace(m.name, '[[:cntrl:]]', '', 'g')) INTO nm
      FROM public.member_names m
     WHERE m.user_id = uid;
    nm := coalesce(nm, '');
  END IF;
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
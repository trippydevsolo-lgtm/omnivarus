CREATE TABLE public.repo_aliases (
  old_name text PRIMARY KEY CHECK (old_name = lower(old_name)),
  repo_id bigint NOT NULL REFERENCES public.repos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX repo_aliases_repo_id_idx ON public.repo_aliases (repo_id);
GRANT SELECT ON public.repo_aliases TO anon, authenticated;
GRANT ALL ON public.repo_aliases TO service_role;
ALTER TABLE public.repo_aliases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read earlier repo names" ON public.repo_aliases
  FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.repo_renamed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF lower(OLD.full_name) = lower(NEW.full_name) THEN
    RETURN NEW;
  END IF;
  -- A failure here must never block a reading or a sweep.
  BEGIN
    INSERT INTO public.repo_aliases (old_name, repo_id)
    VALUES (lower(OLD.full_name), NEW.id)
    ON CONFLICT (old_name) DO UPDATE SET repo_id = excluded.repo_id, created_at = now();
    DELETE FROM public.repo_aliases WHERE old_name = lower(NEW.full_name);

    UPDATE public.pq_scans SET full_name = NEW.full_name WHERE repo_id = NEW.id;

    DELETE FROM public.watchlist_items w
     WHERE lower(w.full_name) = lower(OLD.full_name)
       AND EXISTS (SELECT 1 FROM public.watchlist_items n
                    WHERE n.user_id = w.user_id AND lower(n.full_name) = lower(NEW.full_name));
    UPDATE public.watchlist_items SET full_name = NEW.full_name
     WHERE full_name = OLD.full_name;

    UPDATE public.repo_votes v SET full_name = NEW.full_name
     WHERE v.full_name = OLD.full_name
       AND NOT EXISTS (SELECT 1 FROM public.repo_votes n
                        WHERE n.user_id = v.user_id AND n.full_name = NEW.full_name
                          AND n.kind = v.kind AND n.day = v.day);

    UPDATE public.messages SET room = 'repo:' || lower(NEW.full_name)
     WHERE room = 'repo:' || lower(OLD.full_name);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'repo_renamed: % -> %: %', OLD.full_name, NEW.full_name, SQLERRM;
  END;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.repo_renamed() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER repos_renamed
AFTER UPDATE OF full_name ON public.repos
FOR EACH ROW
WHEN (OLD.full_name IS DISTINCT FROM NEW.full_name)
EXECUTE FUNCTION public.repo_renamed();

CREATE OR REPLACE FUNCTION public.rename_repos(payload jsonb)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  UPDATE public.repos r
     SET full_name = p.full_name,
         owner = split_part(p.full_name, '/', 1),
         name = split_part(p.full_name, '/', 2)
    FROM jsonb_to_recordset(payload) AS p(id bigint, full_name text)
   WHERE r.id = p.id
     AND r.full_name <> p.full_name
     AND p.full_name ~ '^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$'
     AND NOT EXISTS (SELECT 1 FROM public.repos x WHERE x.full_name = p.full_name AND x.id <> p.id);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.rename_repos(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rename_repos(jsonb) TO service_role;

INSERT INTO public.repo_aliases (old_name, repo_id)
SELECT 'facebook/react', id FROM public.repos WHERE full_name = 'react/react'
ON CONFLICT (old_name) DO NOTHING;
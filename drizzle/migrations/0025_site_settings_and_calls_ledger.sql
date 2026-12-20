CREATE TABLE public.site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read site settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins add site settings" ON public.site_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins change site settings" ON public.site_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.site_settings (key, value) VALUES ('maintenance', '{"on": false, "message": ""}'::jsonb);

CREATE TABLE public.calls_ledger (
  day date PRIMARY KEY,
  root text NOT NULL,
  call_count integer NOT NULL,
  prev_root text,
  commit_sha text,
  file_url text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.calls_ledger TO anon, authenticated;
GRANT ALL ON public.calls_ledger TO service_role;
ALTER TABLE public.calls_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read calls fingerprints" ON public.calls_ledger FOR SELECT TO anon, authenticated USING (true);
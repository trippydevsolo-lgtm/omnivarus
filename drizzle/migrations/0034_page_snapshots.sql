-- Saved answers for the slowest public pages (Status, Homepage, Builders). Public data only.
CREATE TABLE public.page_snapshots (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  built_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.page_snapshots TO anon, authenticated;
GRANT ALL ON public.page_snapshots TO service_role;
ALTER TABLE public.page_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read page snapshots" ON public.page_snapshots
  FOR SELECT TO anon, authenticated USING (true);
-- No insert, update or delete policy: only the server (service role) writes rows.
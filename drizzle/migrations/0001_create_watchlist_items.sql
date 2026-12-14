CREATE TABLE public.watchlist_items (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 3 AND 210),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, full_name)
);
GRANT SELECT, INSERT, DELETE ON public.watchlist_items TO authenticated;
GRANT ALL ON public.watchlist_items TO service_role;
ALTER TABLE public.watchlist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own watchlist" ON public.watchlist_items FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add to own watchlist" ON public.watchlist_items FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users remove from own watchlist" ON public.watchlist_items FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
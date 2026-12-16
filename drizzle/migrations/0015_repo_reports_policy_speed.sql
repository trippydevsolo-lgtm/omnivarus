DROP POLICY "Members file their own reports" ON public.repo_reports;
DROP POLICY "Members read their own reports" ON public.repo_reports;
CREATE POLICY "Members file their own reports" ON public.repo_reports FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Members read their own reports" ON public.repo_reports FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
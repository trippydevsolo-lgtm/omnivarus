CREATE OR REPLACE FUNCTION public.follow_totals(max_rows integer DEFAULT 100)
RETURNS TABLE (login text, follows integer, recent integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT min(f.login) AS login,
         count(*)::integer AS follows,
         count(*) FILTER (WHERE f.created_at >= now() - interval '7 days')::integer AS recent
  FROM public.followed_builders f
  GROUP BY lower(f.login)
  ORDER BY 3 DESC, 2 DESC, 1
  LIMIT least(greatest(max_rows, 1), 500);
$$;
REVOKE ALL ON FUNCTION public.follow_totals(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.follow_totals(integer) TO service_role;
CREATE INDEX IF NOT EXISTS followed_builders_login_lower_idx ON public.followed_builders (lower(login));
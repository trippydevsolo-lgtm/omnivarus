CREATE FUNCTION public.repo_sparks(ids bigint[])
RETURNS TABLE (repo_id bigint, points integer[]) LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT s.repo_id, array_agg(s.stars ORDER BY s.taken_at)
    FROM (
      SELECT rs.repo_id, rs.stars::integer AS stars, rs.taken_at,
             row_number() OVER (PARTITION BY rs.repo_id ORDER BY rs.taken_at DESC) AS rn
        FROM public.repo_snapshots rs
       WHERE rs.repo_id = ANY (ids[1:120])
    ) s
   WHERE s.rn <= 30
   GROUP BY s.repo_id;
$$;
GRANT EXECUTE ON FUNCTION public.repo_sparks(bigint[]) TO anon, authenticated, service_role;
-- ABASS ACADEMY: harden SECURITY DEFINER function search paths
-- Keep required public/auth objects available while prioritizing system catalog.
ALTER FUNCTION public.can_access_course(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.can_manage_course(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.course_analytics(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.enroll_in_course(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.get_attempt_review(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.is_admin() SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.is_staff() SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.start_quiz_attempt(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.student_analytics(uuid) SET search_path = pg_catalog, public, auth;
ALTER FUNCTION public.submit_quiz_attempt(uuid, jsonb) SET search_path = pg_catalog, public, auth;

-- Avoid per-row re-evaluation of auth.uid() in RLS predicates.
DO $$
DECLARE
  r record;
  stmt text;
  using_expr text;
  check_expr text;
BEGIN
  FOR r IN
    SELECT n.nspname, c.relname, p.polname,
           pg_get_expr(p.polqual, p.polrelid) AS qual,
           pg_get_expr(p.polwithcheck, p.polrelid) AS with_check
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND (
        coalesce(pg_get_expr(p.polqual, p.polrelid), '') LIKE '%auth.uid()%'
        OR coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') LIKE '%auth.uid()%'
      )
  LOOP
    stmt := format('ALTER POLICY %I ON %I.%I', r.polname, r.nspname, r.relname);
    using_expr := r.qual;
    check_expr := r.with_check;
    IF using_expr IS NOT NULL THEN
      stmt := stmt || format(' USING (%s)', replace(using_expr, 'auth.uid()', '(select auth.uid())'));
    END IF;
    IF check_expr IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK (%s)', replace(check_expr, 'auth.uid()', '(select auth.uid())'));
    END IF;
    EXECUTE stmt;
  END LOOP;
END
$$;

-- Move authorization helpers out of the exposed public API schema.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

ALTER FUNCTION public.can_access_course(uuid) SET SCHEMA private;
ALTER FUNCTION public.can_manage_course(uuid) SET SCHEMA private;
ALTER FUNCTION public.is_admin() SET SCHEMA private;
ALTER FUNCTION public.is_staff() SET SCHEMA private;

ALTER FUNCTION private.can_access_course(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION private.can_manage_course(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION private.is_admin() SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION private.is_staff() SET search_path = pg_catalog, private, public, auth;

ALTER FUNCTION public.course_analytics(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION public.enroll_in_course(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION public.get_attempt_review(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION public.start_quiz_attempt(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION public.student_analytics(uuid) SET search_path = pg_catalog, private, public, auth;
ALTER FUNCTION public.submit_quiz_attempt(uuid, jsonb) SET search_path = pg_catalog, private, public, auth;

REVOKE ALL ON FUNCTION private.can_access_course(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_manage_course(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_access_course(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_manage_course(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated;

-- Anonymous visitors may only see published courses; authenticated access
-- retains the existing staff/course-access checks.
DROP POLICY IF EXISTS courses_select ON public.courses;
CREATE POLICY courses_public_select ON public.courses
  FOR SELECT TO anon
  USING (status = 'published'::publish_status);
CREATE POLICY courses_select ON public.courses
  FOR SELECT TO authenticated
  USING (
    status = 'published'::publish_status
    OR private.can_manage_course(id)
    OR ((teacher_id = (select auth.uid())) AND private.is_staff())
  );

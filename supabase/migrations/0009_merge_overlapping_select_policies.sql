-- Merge the two intentional SELECT paths per table into single policies.
DROP POLICY IF EXISTS progress_own ON public.lesson_progress;
DROP POLICY IF EXISTS progress_staff ON public.lesson_progress;
CREATE POLICY progress_select ON public.lesson_progress FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.lessons l
      WHERE l.id = lesson_progress.lesson_id
        AND private.can_manage_course(l.course_id)
    )
  );

DROP POLICY IF EXISTS units_authenticated_free_preview_select ON public.units;
DROP POLICY IF EXISTS units_select ON public.units;
CREATE POLICY units_select ON public.units FOR SELECT TO authenticated
  USING (
    private.can_manage_course(course_id)
    OR (
      status = 'published'::publish_status
      AND private.can_access_course(course_id)
    )
    OR (
      status = 'published'::publish_status
      AND EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = units.course_id
          AND c.status = 'published'::publish_status
      )
      AND EXISTS (
        SELECT 1 FROM public.lessons l
        WHERE l.unit_id = units.id
          AND l.course_id = units.course_id
          AND l.status = 'published'::publish_status
          AND l.is_free_preview = true
      )
    )
  );

-- Split FOR ALL policies so read operations do not evaluate write policies.
-- The USING and WITH CHECK predicates are preserved for each write command.

DROP POLICY IF EXISTS ann_write ON public.announcements;
CREATE POLICY ann_write_insert ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (private.is_staff() AND author_id = (select auth.uid()) AND (course_id IS NULL OR private.can_manage_course(course_id)));
CREATE POLICY ann_write_update ON public.announcements FOR UPDATE TO authenticated
  USING (private.is_admin() OR (private.is_staff() AND (author_id = (select auth.uid()) OR (course_id IS NOT NULL AND private.can_manage_course(course_id)))))
  WITH CHECK (private.is_staff() AND author_id = (select auth.uid()) AND (course_id IS NULL OR private.can_manage_course(course_id)));
CREATE POLICY ann_write_delete ON public.announcements FOR DELETE TO authenticated
  USING (private.is_admin() OR (private.is_staff() AND (author_id = (select auth.uid()) OR (course_id IS NOT NULL AND private.can_manage_course(course_id)))));

DROP POLICY IF EXISTS progress_own ON public.lesson_progress;
CREATE POLICY progress_own ON public.lesson_progress FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY progress_own_insert ON public.lesson_progress FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND EXISTS (
    SELECT 1 FROM public.lessons l
    WHERE l.id = lesson_progress.lesson_id
      AND l.status = 'published'::publish_status
      AND private.can_access_course(l.course_id)
  ));
CREATE POLICY progress_own_update ON public.lesson_progress FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()) AND EXISTS (
    SELECT 1 FROM public.lessons l
    WHERE l.id = lesson_progress.lesson_id
      AND l.status = 'published'::publish_status
      AND private.can_access_course(l.course_id)
  ));
CREATE POLICY progress_own_delete ON public.lesson_progress FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS lessons_write ON public.lessons;
CREATE POLICY lessons_write_insert ON public.lessons FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_course(course_id) AND EXISTS (
    SELECT 1 FROM public.units u WHERE u.id = lessons.unit_id AND u.course_id = lessons.course_id
  ));
CREATE POLICY lessons_write_update ON public.lessons FOR UPDATE TO authenticated
  USING (private.can_manage_course(course_id))
  WITH CHECK (private.can_manage_course(course_id) AND EXISTS (
    SELECT 1 FROM public.units u WHERE u.id = lessons.unit_id AND u.course_id = lessons.course_id
  ));
CREATE POLICY lessons_write_delete ON public.lessons FOR DELETE TO authenticated
  USING (private.can_manage_course(course_id));

DROP POLICY IF EXISTS options_write ON public.question_options;
CREATE POLICY options_write_insert ON public.question_options FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.questions x JOIN public.quizzes q ON q.id = x.quiz_id
    WHERE x.id = question_options.question_id AND private.can_manage_course(q.course_id)
  ));
CREATE POLICY options_write_update ON public.question_options FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.questions x JOIN public.quizzes q ON q.id = x.quiz_id
    WHERE x.id = question_options.question_id AND private.can_manage_course(q.course_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.questions x JOIN public.quizzes q ON q.id = x.quiz_id
    WHERE x.id = question_options.question_id AND private.can_manage_course(q.course_id)
  ));
CREATE POLICY options_write_delete ON public.question_options FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.questions x JOIN public.quizzes q ON q.id = x.quiz_id
    WHERE x.id = question_options.question_id AND private.can_manage_course(q.course_id)
  ));

DROP POLICY IF EXISTS questions_write ON public.questions;
CREATE POLICY questions_write_insert ON public.questions FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.quizzes q WHERE q.id = questions.quiz_id AND private.can_manage_course(q.course_id)
  ));
CREATE POLICY questions_write_update ON public.questions FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quizzes q WHERE q.id = questions.quiz_id AND private.can_manage_course(q.course_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.quizzes q WHERE q.id = questions.quiz_id AND private.can_manage_course(q.course_id)
  ));
CREATE POLICY questions_write_delete ON public.questions FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.quizzes q WHERE q.id = questions.quiz_id AND private.can_manage_course(q.course_id)
  ));

DROP POLICY IF EXISTS quizzes_write ON public.quizzes;
CREATE POLICY quizzes_write_insert ON public.quizzes FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_course(course_id));
CREATE POLICY quizzes_write_update ON public.quizzes FOR UPDATE TO authenticated
  USING (private.can_manage_course(course_id))
  WITH CHECK (private.can_manage_course(course_id));
CREATE POLICY quizzes_write_delete ON public.quizzes FOR DELETE TO authenticated
  USING (private.can_manage_course(course_id));

DROP POLICY IF EXISTS resources_write ON public.resources;
CREATE POLICY resources_write_insert ON public.resources FOR INSERT TO authenticated
  WITH CHECK (((course_id IS NULL) AND private.is_staff()) OR ((course_id IS NOT NULL) AND private.can_manage_course(course_id)));
CREATE POLICY resources_write_update ON public.resources FOR UPDATE TO authenticated
  USING (((course_id IS NULL) AND private.is_staff()) OR ((course_id IS NOT NULL) AND private.can_manage_course(course_id)))
  WITH CHECK (((course_id IS NULL) AND private.is_staff()) OR ((course_id IS NOT NULL) AND private.can_manage_course(course_id)));
CREATE POLICY resources_write_delete ON public.resources FOR DELETE TO authenticated
  USING (((course_id IS NULL) AND private.is_staff()) OR ((course_id IS NOT NULL) AND private.can_manage_course(course_id)));

DROP POLICY IF EXISTS units_write ON public.units;
CREATE POLICY units_write_insert ON public.units FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_course(course_id));
CREATE POLICY units_write_update ON public.units FOR UPDATE TO authenticated
  USING (private.can_manage_course(course_id))
  WITH CHECK (private.can_manage_course(course_id));
CREATE POLICY units_write_delete ON public.units FOR DELETE TO authenticated
  USING (private.can_manage_course(course_id));

-- The former admin and self-update policies are equivalent to this OR policy.
DROP POLICY IF EXISTS profiles_update_admin ON public.profiles;
DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated
  USING (private.is_admin() OR id = (select auth.uid()))
  WITH CHECK (private.is_admin() OR id = (select auth.uid()));

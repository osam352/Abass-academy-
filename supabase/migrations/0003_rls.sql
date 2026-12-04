-- Row Level Security. Permissions are enforced in the database, not only hidden in the UI.
alter table profiles enable row level security;
alter table courses enable row level security;
alter table course_enrollments enable row level security;
alter table units enable row level security;
alter table lessons enable row level security;
alter table lesson_progress enable row level security;
alter table resources enable row level security;
alter table quizzes enable row level security;
alter table questions enable row level security;
alter table question_options enable row level security;
alter table question_keys enable row level security;
alter table quiz_attempts enable row level security;
alter table quiz_answers enable row level security;
alter table announcements enable row level security;
alter table notifications enable row level security;
alter table contact_messages enable row level security;

-- Table privileges: start from nothing, then grant what each role needs (RLS narrows further).
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated;

grant select on courses to anon, authenticated;
grant insert on contact_messages to anon, authenticated;
grant select, update on profiles to authenticated;
grant select, insert, update, delete on courses, units, lessons, resources, quizzes, questions, question_options, announcements to authenticated;
grant select, insert, update, delete on question_keys to authenticated;      -- policies below allow staff only
grant select, delete on course_enrollments to authenticated;
grant select, insert, update on lesson_progress to authenticated;
grant select, delete on quiz_attempts to authenticated;
grant select on quiz_answers to authenticated;                                -- staff only by policy
grant select, delete on notifications to authenticated;
grant update (read_at) on notifications to authenticated;
grant select on contact_messages to authenticated;                            -- admin only by policy

-- Functions callable by the browser (each checks auth.uid() itself).
grant execute on function is_admin(), is_staff(), can_manage_course(uuid), can_access_course(uuid) to anon, authenticated;
grant execute on function norm_ar(text) to anon, authenticated;
grant execute on function enroll_in_course(uuid), start_quiz_attempt(uuid), submit_quiz_attempt(uuid, jsonb), get_attempt_review(uuid),
    search_content(text), student_analytics(uuid), course_analytics(uuid) to authenticated;

-- profiles
create policy profiles_select on profiles for select to authenticated using (
    id = auth.uid() or is_admin() or (is_staff() and exists (
        select 1 from course_enrollments e join courses c on c.id = e.course_id where e.user_id = profiles.id and c.teacher_id = auth.uid())));
create policy profiles_update_self on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on profiles for update to authenticated using (is_admin()) with check (is_admin());

-- courses
create policy courses_select on courses for select to anon, authenticated using (status = 'published' or can_manage_course(id) or (teacher_id = auth.uid() and is_staff()));
create policy courses_insert on courses for insert to authenticated with check (is_staff() and (teacher_id = auth.uid() or is_admin()));
create policy courses_update on courses for update to authenticated using (can_manage_course(id)) with check (can_manage_course(id) and (teacher_id = auth.uid() or is_admin()));
create policy courses_delete on courses for delete to authenticated using (can_manage_course(id));

-- enrollments (created only through enroll_in_course)
create policy enroll_select on course_enrollments for select to authenticated using (user_id = auth.uid() or can_manage_course(course_id));
create policy enroll_delete on course_enrollments for delete to authenticated using (user_id = auth.uid() or can_manage_course(course_id));

-- units
create policy units_select on units for select to authenticated using (can_manage_course(course_id) or (status = 'published' and can_access_course(course_id)));
create policy units_write on units for all to authenticated using (can_manage_course(course_id)) with check (can_manage_course(course_id));

-- lessons: published lessons of an accessible course, or a free preview of a published course
create policy lessons_select on lessons for select to authenticated using (
    can_manage_course(course_id) or (status = 'published' and (can_access_course(course_id) or (is_free_preview and exists (select 1 from courses c where c.id = course_id and c.status = 'published')))));
create policy lessons_write on lessons for all to authenticated using (can_manage_course(course_id))
    with check (can_manage_course(course_id) and exists (select 1 from units u where u.id = unit_id and u.course_id = lessons.course_id));

-- lesson progress: own rows only; staff can read their students' rows
create policy progress_own on lesson_progress for all to authenticated using (user_id = auth.uid())
    with check (user_id = auth.uid() and exists (select 1 from lessons l where l.id = lesson_id and l.status = 'published' and can_access_course(l.course_id)));
create policy progress_staff on lesson_progress for select to authenticated using (exists (select 1 from lessons l where l.id = lesson_id and can_manage_course(l.course_id)));

-- resources
create policy resources_select on resources for select to authenticated using (
    (course_id is null and (status = 'published' or is_staff())) or (course_id is not null and (can_manage_course(course_id) or (status = 'published' and can_access_course(course_id)))));
create policy resources_write on resources for all to authenticated
    using ((course_id is null and is_staff()) or (course_id is not null and can_manage_course(course_id)))
    with check ((course_id is null and is_staff()) or (course_id is not null and can_manage_course(course_id)));

-- quizzes / questions / options / keys
create policy quizzes_select on quizzes for select to authenticated using (can_manage_course(course_id) or (status = 'published' and can_access_course(course_id)));
create policy quizzes_write on quizzes for all to authenticated using (can_manage_course(course_id)) with check (can_manage_course(course_id));
create policy questions_select on questions for select to authenticated using (exists (select 1 from quizzes q where q.id = quiz_id and (can_manage_course(q.course_id) or (q.status = 'published' and can_access_course(q.course_id)))));
create policy questions_write on questions for all to authenticated using (exists (select 1 from quizzes q where q.id = quiz_id and can_manage_course(q.course_id)))
    with check (exists (select 1 from quizzes q where q.id = quiz_id and can_manage_course(q.course_id)));
create policy options_select on question_options for select to authenticated using (exists (select 1 from questions x join quizzes q on q.id = x.quiz_id where x.id = question_id and (can_manage_course(q.course_id) or (q.status = 'published' and can_access_course(q.course_id)))));
create policy options_write on question_options for all to authenticated using (exists (select 1 from questions x join quizzes q on q.id = x.quiz_id where x.id = question_id and can_manage_course(q.course_id)))
    with check (exists (select 1 from questions x join quizzes q on q.id = x.quiz_id where x.id = question_id and can_manage_course(q.course_id)));
create policy keys_staff on question_keys for all to authenticated using (exists (select 1 from questions x join quizzes q on q.id = x.quiz_id where x.id = question_id and can_manage_course(q.course_id)))
    with check (exists (select 1 from questions x join quizzes q on q.id = x.quiz_id where x.id = question_id and can_manage_course(q.course_id)));

-- attempts and answers (created and graded only by the security definer functions)
create policy attempts_select on quiz_attempts for select to authenticated using (user_id = auth.uid() or exists (select 1 from quizzes q where q.id = quiz_id and can_manage_course(q.course_id)));
create policy attempts_delete on quiz_attempts for delete to authenticated using (exists (select 1 from quizzes q where q.id = quiz_id and can_manage_course(q.course_id)));
create policy answers_staff on quiz_answers for select to authenticated using (exists (select 1 from quiz_attempts a join quizzes q on q.id = a.quiz_id where a.id = attempt_id and can_manage_course(q.course_id)));

-- announcements
create policy ann_select on announcements for select to authenticated using (
    (status = 'published' and (course_id is null or can_access_course(course_id))) or author_id = auth.uid() or is_admin() or (course_id is not null and can_manage_course(course_id)));
create policy ann_write on announcements for all to authenticated
    using (is_admin() or (is_staff() and (author_id = auth.uid() or (course_id is not null and can_manage_course(course_id)))))
    with check (is_staff() and author_id = auth.uid() and (course_id is null or can_manage_course(course_id)));

-- notifications
create policy notif_select on notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on notifications for delete to authenticated using (user_id = auth.uid());

-- contact form: anyone may send, only admins read
create policy contact_insert on contact_messages for insert to anon, authenticated with check (true);
create policy contact_select on contact_messages for select to authenticated using (is_admin());

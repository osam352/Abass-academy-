-- Helpers, triggers and server-side logic (grading happens here, never in the browser).

create function is_admin() returns boolean language sql stable security definer set search_path = pg_catalog, public as $
    select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and is_active)
$$;
create function is_staff() returns boolean language sql stable security definer set search_path = public as $$
    select exists (select 1 from profiles where id = auth.uid() and role in ('teacher', 'admin') and is_active)
$$;
create function can_manage_course(cid uuid) returns boolean language sql stable security definer set search_path = public as $$
    select is_admin() or (is_staff() and exists (select 1 from courses c where c.id = cid and c.teacher_id = auth.uid()))
$$;
create function can_access_course(cid uuid) returns boolean language sql stable security definer set search_path = public as $$
    select can_manage_course(cid) or exists (
        select 1 from courses c where c.id = cid and c.status = 'published' and (
            c.is_free or exists (select 1 from course_enrollments e where e.course_id = c.id and e.user_id = auth.uid())
        ) and auth.uid() is not null
    )
$$;

-- Arabic normalisation used for grading text answers: strips tashkeel and tatweel, unifies alef, ya and ta marbuta.
create function norm_ar(t text) returns text language sql immutable as $$
    select btrim(regexp_replace(
        translate(regexp_replace(coalesce(t, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g'), 'إأآٱىة', 'اااايه'),
        '\s+', ' ', 'g'))
$$;

-- New auth user -> profile. The role is ALWAYS student; user metadata is never trusted for roles.
create function handle_new_user() returns trigger language plpgsql security definer set search_path = pg_catalog, public as $
declare g text := new.raw_user_meta_data ->> 'grade';
begin
    insert into profiles (id, full_name, grade)
    values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
        case when g in ('الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي', 'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي') then g end);
    return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Block privilege escalation: only an admin (or the service role / SQL editor, where auth.uid() is null) may change role or active state.
create function guard_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
    if auth.uid() is not null and not is_admin() and (new.role is distinct from old.role or new.is_active is distinct from old.is_active or new.id <> old.id) then
        raise exception 'غير مسموح بتغيير الدور أو حالة الحساب';
    end if;
    return new;
end $$;
create trigger profiles_guard before update on profiles for each row execute function guard_profile();

create function enroll_in_course(cid uuid) returns void language plpgsql security definer set search_path = public as $$
declare c courses;
begin
    if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;
    select * into c from courses where id = cid and status = 'published';
    if not found then raise exception 'الكورس غير متاح'; end if;
    if not c.is_free then raise exception 'الكورس المدفوع يحتاج تفعيل الاشتراك من الأستاذ'; end if;
    insert into course_enrollments (user_id, course_id) values (auth.uid(), cid) on conflict do nothing;
end $$;

create function start_quiz_attempt(qid uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare q quizzes; n int; a uuid;
begin
    if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;
    select * into q from quizzes where id = qid and status = 'published';
    if not found or not can_access_course(q.course_id) then raise exception 'الاختبار غير متاح'; end if;
    select id into a from quiz_attempts where quiz_id = qid and user_id = auth.uid() and status = 'in_progress'
        and (q.time_limit_minutes is null or started_at + make_interval(mins => q.time_limit_minutes) + interval '2 minutes' > now())
        order by started_at desc limit 1;
    if a is not null then return a; end if;
    select count(*) into n from quiz_attempts where quiz_id = qid and user_id = auth.uid();
    if q.max_attempts is not null and n >= q.max_attempts then raise exception 'استنفدت عدد المحاولات'; end if;
    insert into quiz_attempts (quiz_id, user_id) values (qid, auth.uid()) returning id into a;
    return a;
end $$;

-- answers: [{"question_id": "...", "option_id": "...", "answer_text": "..."}]
create function submit_quiz_attempt(aid uuid, answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a quiz_attempts; q quizzes; r record; ans jsonb; k question_keys; ok boolean; pts numeric; total numeric := 0; got numeric := 0;
    late boolean; stats jsonb := '{}'::jsonb; t jsonb; oid uuid; txt text;
begin
    select * into a from quiz_attempts where id = aid and user_id = auth.uid() for update;
    if not found then raise exception 'المحاولة غير موجودة'; end if;
    if a.status = 'submitted' then raise exception 'تم تسليم هذه المحاولة من قبل'; end if;
    select * into q from quizzes where id = a.quiz_id;
    late := q.time_limit_minutes is not null and now() > a.started_at + make_interval(mins => q.time_limit_minutes) + interval '2 minutes';
    for r in select * from questions where quiz_id = a.quiz_id order by position loop
        total := total + r.points; ok := false; oid := null; txt := null;
        select x into ans from jsonb_array_elements(coalesce(answers, '[]'::jsonb)) x where x ->> 'question_id' = r.id::text limit 1;
        if ans is not null and not late then
            txt := left(ans ->> 'answer_text', 1000);
            begin oid := nullif(ans ->> 'option_id', '')::uuid; exception when others then oid := null; end;
            select * into k from question_keys where question_id = r.id;
            if found then
                if r.type in ('mcq', 'true_false', 'parse') then
                    ok := oid is not null and oid = k.correct_option_id and exists (select 1 from question_options o where o.id = oid and o.question_id = r.id);
                elsif r.type in ('fill_blank', 'extract') then
                    ok := txt is not null and exists (select 1 from unnest(k.accepted_answers) z where norm_ar(z) = norm_ar(txt));
                else
                    ok := txt is not null and exists (select 1 from unnest(k.keywords) z where position(norm_ar(z) in norm_ar(txt)) > 0);
                end if;
            end if;
        end if;
        pts := case when ok then r.points else 0 end; got := got + pts;
        if oid is not null and not exists (select 1 from question_options o where o.id = oid and o.question_id = r.id) then oid := null; end if;
        insert into quiz_answers (attempt_id, question_id, option_id, answer_text, is_correct, points_awarded) values (aid, r.id, oid, txt, ok, pts);
        t := coalesce(stats -> r.topic, '{"correct":0,"total":0}'::jsonb);
        stats := jsonb_set(stats, array[r.topic], jsonb_build_object('correct', (t ->> 'correct')::int + case when ok then 1 else 0 end, 'total', (t ->> 'total')::int + 1));
    end loop;
    update quiz_attempts set status = 'submitted', submitted_at = now(), score = got, max_score = total,
        pct = case when total > 0 then round(got / total * 100, 2) else 0 end, topic_stats = stats where id = aid;
    insert into notifications (user_id, type, title, body, link)
        values (auth.uid(), 'quiz_result', 'نتيجة اختبار: ' || q.title, got || ' من ' || total, '/quizzes/' || q.id || '/result/' || aid);
    return jsonb_build_object('attempt_id', aid, 'score', got, 'max_score', total, 'pct', case when total > 0 then round(got / total * 100, 2) else 0 end, 'topics', stats, 'late', late);
end $$;

-- Correct answers are returned only for a submitted attempt of the caller, and only if the quiz allows review.
create function get_attempt_review(aid uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare a quiz_attempts; q quizzes;
begin
    select * into a from quiz_attempts where id = aid;
    if not found or (a.user_id <> auth.uid() and not can_manage_course((select course_id from quizzes where id = a.quiz_id))) then raise exception 'غير مسموح'; end if;
    if a.status <> 'submitted' then raise exception 'سلّم الاختبار أولًا'; end if;
    select * into q from quizzes where id = a.quiz_id;
    if not q.review_allowed and a.user_id = auth.uid() then raise exception 'مراجعة الإجابات غير متاحة لهذا الاختبار'; end if;
    return coalesce((select jsonb_agg(jsonb_build_object(
        'question_id', qu.id, 'prompt', qu.prompt, 'topic', qu.topic, 'explanation', k.explanation,
        'your_answer', coalesce(qa.answer_text, (select label from question_options where id = qa.option_id)),
        'is_correct', coalesce(qa.is_correct, false),
        'correct_answer', coalesce((select label from question_options where id = k.correct_option_id), k.accepted_answers[1], array_to_string(k.keywords, ' / '))
    ) order by qu.position)
    from questions qu left join quiz_answers qa on qa.question_id = qu.id and qa.attempt_id = aid left join question_keys k on k.question_id = qu.id
    where qu.quiz_id = a.quiz_id), '[]'::jsonb);
end $$;

-- Students may only upsert their own progress through RLS; this keeps completion timestamps honest.
create function lesson_progress_stamp() returns trigger language plpgsql as $$
begin
    new.updated_at = now();
    if new.completed and (tg_op = 'INSERT' or not old.completed) then new.completed_at = now(); end if;
    if not new.completed then new.completed_at = null; end if;
    return new;
end $$;
create trigger lesson_progress_stamp_t before insert or update on lesson_progress for each row execute function lesson_progress_stamp();

-- Notifications on publish
create function notify_enrolled(cid uuid, ntype notification_type, ttl text, bd text, lnk text) returns void language sql security definer set search_path = public as $$
    insert into notifications (user_id, type, title, body, link)
    select e.user_id, ntype, ttl, bd, lnk from course_enrollments e where e.course_id = cid
$$;
revoke all on function notify_enrolled(uuid, notification_type, text, text, text) from public, anon, authenticated;

create function trg_lesson_published() returns trigger language plpgsql security definer set search_path = public as $$
begin
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
        perform notify_enrolled(new.course_id, 'new_lesson', 'درس جديد: ' || new.title, '', '/lessons/' || new.id);
    end if;
    return new;
end $$;
create trigger lessons_notify after insert or update of status on lessons for each row execute function trg_lesson_published();

create function trg_quiz_published() returns trigger language plpgsql security definer set search_path = public as $$
begin
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
        perform notify_enrolled(new.course_id, 'new_quiz', 'اختبار جديد: ' || new.title, '', '/quizzes/' || new.id);
    end if;
    return new;
end $$;
create trigger quizzes_notify after insert or update of status on quizzes for each row execute function trg_quiz_published();

create function trg_announcement_published() returns trigger language plpgsql security definer set search_path = public as $$
begin
    if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
        new.published_at = coalesce(new.published_at, now());
        if new.course_id is null then
            insert into notifications (user_id, type, title, body, link)
            select p.id, 'announcement', new.title, left(new.body, 200), '/announcements' from profiles p where p.role = 'student' and p.is_active;
        else
            perform notify_enrolled(new.course_id, 'announcement', new.title, left(new.body, 200), '/announcements');
        end if;
    end if;
    return new;
end $$;
create trigger announcements_notify before insert or update of status on announcements for each row execute function trg_announcement_published();

-- Search: runs as the caller so RLS decides what is visible.
create function search_content(term text) returns table (kind text, id uuid, title text, snippet text, course_id uuid)
language sql stable security invoker set search_path = public as $$
    select 'course', c.id, c.title, left(c.description, 120), c.id from courses c where length(btrim(term)) >= 2 and (norm_ar(c.title) like '%' || norm_ar(term) || '%' or norm_ar(c.description) like '%' || norm_ar(term) || '%')
    union all
    select 'lesson', l.id, l.title, left(l.description, 120), l.course_id from lessons l where length(btrim(term)) >= 2 and (norm_ar(l.title) like '%' || norm_ar(term) || '%' or norm_ar(l.body) like '%' || norm_ar(term) || '%' or norm_ar(l.rule_text) like '%' || norm_ar(term) || '%')
    union all
    select 'quiz', z.id, z.title, left(z.description, 120), z.course_id from quizzes z where length(btrim(term)) >= 2 and norm_ar(z.title) like '%' || norm_ar(term) || '%'
    union all
    select 'resource', r.id, r.title, left(r.description, 120), r.course_id from resources r where length(btrim(term)) >= 2 and (norm_ar(r.description) like '%' || norm_ar(term) || '%' or norm_ar(r.title) like '%' || norm_ar(term) || '%')
$$;

-- Analytics. A student sees their own; staff see the students of courses they manage.
create function student_analytics(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
    if uid <> auth.uid() and not (is_admin() or (is_staff() and exists (
        select 1 from course_enrollments e join courses c on c.id = e.course_id where e.user_id = uid and c.teacher_id = auth.uid()))) then
        raise exception 'غير مسموح';
    end if;
    select jsonb_build_object(
        'courses', coalesce((select jsonb_agg(jsonb_build_object('course_id', c.id, 'title', c.title,
            'lessons_total', (select count(*) from lessons l where l.course_id = c.id and l.status = 'published'),
            'lessons_done', (select count(*) from lesson_progress p join lessons l on l.id = p.lesson_id where l.course_id = c.id and l.status = 'published' and p.user_id = uid and p.completed)))
            from course_enrollments e join courses c on c.id = e.course_id where e.user_id = uid), '[]'::jsonb),
        'attempts', coalesce((select jsonb_agg(jsonb_build_object('quiz_id', a.quiz_id, 'title', q.title, 'pct', a.pct, 'at', a.submitted_at) order by a.submitted_at)
            from quiz_attempts a join quizzes q on q.id = a.quiz_id where a.user_id = uid and a.status = 'submitted'), '[]'::jsonb),
        'average_pct', (select round(avg(pct), 1) from quiz_attempts where user_id = uid and status = 'submitted'),
        'weak_topics', coalesce((select jsonb_agg(t.topic order by t.ratio) from (
            select s.key as topic, sum((s.value ->> 'correct')::int)::numeric / nullif(sum((s.value ->> 'total')::int), 0) as ratio
            from quiz_attempts a, jsonb_each(a.topic_stats) s where a.user_id = uid and a.status = 'submitted' group by s.key) t where t.ratio < 0.7), '[]'::jsonb)
    ) into res;
    return res;
end $$;

create function course_analytics(cid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
    if not can_manage_course(cid) then raise exception 'غير مسموح'; end if;
    return jsonb_build_object(
        'students', (select count(*) from course_enrollments where course_id = cid),
        'lessons_completed', (select count(*) from lesson_progress p join lessons l on l.id = p.lesson_id where l.course_id = cid and p.completed),
        'quizzes', coalesce((select jsonb_agg(jsonb_build_object('quiz_id', q.id, 'title', q.title,
            'attempts', (select count(*) from quiz_attempts a where a.quiz_id = q.id and a.status = 'submitted'),
            'average_pct', (select round(avg(pct), 1) from quiz_attempts a where a.quiz_id = q.id and a.status = 'submitted'))) from quizzes q where q.course_id = cid), '[]'::jsonb));
end $$;

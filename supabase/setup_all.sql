-- ABASS ACADEMY: core schema. Run with the Supabase CLI (supabase db push) or paste in the SQL editor in order.

create type user_role as enum ('student', 'teacher', 'admin');
create type publish_status as enum ('draft', 'published');
create type resource_kind as enum ('note', 'summary', 'worksheet', 'exam', 'mindmap', 'pdf', 'revision');
create type question_type as enum ('mcq', 'true_false', 'short_answer', 'fill_blank', 'extract', 'parse');
create type attempt_status as enum ('in_progress', 'submitted');
create type notification_type as enum ('new_lesson', 'new_quiz', 'announcement', 'course_update', 'quiz_result', 'review_reminder');

create table profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text not null default '' check (char_length(full_name) <= 120),
    grade text check (grade is null or grade in ('الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي', 'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي', 'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي')),
    phone text check (phone is null or phone ~ '^[0-9+]{8,15}$'),
    role user_role not null default 'student',
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table courses (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
    title text not null check (char_length(title) between 2 and 160),
    description text not null default '',
    thumbnail_path text,
    grade text not null,
    subject text not null default 'اللغة العربية',
    level text not null default 'أساسي',
    teacher_id uuid not null references profiles (id),
    is_free boolean not null default true,
    price_egp numeric(10, 2) not null default 0 check (price_egp >= 0),
    status publish_status not null default 'draft',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index courses_status_idx on courses (status);
create index courses_teacher_idx on courses (teacher_id);

create table course_enrollments (
    user_id uuid not null references profiles (id) on delete cascade,
    course_id uuid not null references courses (id) on delete cascade,
    enrolled_at timestamptz not null default now(),
    primary key (user_id, course_id)
);
create index enroll_course_idx on course_enrollments (course_id);

create table units (
    id uuid primary key default gen_random_uuid(),
    course_id uuid not null references courses (id) on delete cascade,
    title text not null check (char_length(title) between 2 and 160),
    position int not null default 0,
    status publish_status not null default 'draft',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index units_course_idx on units (course_id, position);

create table lessons (
    id uuid primary key default gen_random_uuid(),
    course_id uuid not null references courses (id) on delete cascade,
    unit_id uuid not null references units (id) on delete cascade,
    title text not null check (char_length(title) between 2 and 160),
    description text not null default '',
    body text not null default '',
    rule_text text not null default '',
    video_url text,
    video_path text,
    poster_path text,
    duration_seconds int check (duration_seconds is null or duration_seconds >= 0),
    position int not null default 0,
    is_free_preview boolean not null default false,
    status publish_status not null default 'draft',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (video_url is null or video_url ~ '^https://')
);
create index lessons_unit_idx on lessons (unit_id, position);
create index lessons_course_idx on lessons (course_id);

create table lesson_progress (
    user_id uuid not null references profiles (id) on delete cascade,
    lesson_id uuid not null references lessons (id) on delete cascade,
    completed boolean not null default false,
    completed_at timestamptz,
    last_position_seconds int not null default 0 check (last_position_seconds >= 0),
    updated_at timestamptz not null default now(),
    primary key (user_id, lesson_id)
);

create table resources (
    id uuid primary key default gen_random_uuid(),
    course_id uuid references courses (id) on delete cascade,
    unit_id uuid references units (id) on delete set null,
    lesson_id uuid references lessons (id) on delete set null,
    title text not null check (char_length(title) between 2 and 160),
    description text not null default '',
    kind resource_kind not null,
    grade text,
    subject text not null default 'اللغة العربية',
    file_path text,
    status publish_status not null default 'draft',
    uploaded_by uuid references profiles (id),
    created_at timestamptz not null default now()
);
create index resources_filter_idx on resources (status, kind, grade);

create table quizzes (
    id uuid primary key default gen_random_uuid(),
    course_id uuid not null references courses (id) on delete cascade,
    lesson_id uuid references lessons (id) on delete set null,
    title text not null check (char_length(title) between 2 and 160),
    description text not null default '',
    time_limit_minutes int check (time_limit_minutes is null or time_limit_minutes between 1 and 300),
    max_attempts int check (max_attempts is null or max_attempts >= 1),
    shuffle_questions boolean not null default false,
    review_allowed boolean not null default true,
    status publish_status not null default 'draft',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index quizzes_course_idx on quizzes (course_id);

create table questions (
    id uuid primary key default gen_random_uuid(),
    quiz_id uuid not null references quizzes (id) on delete cascade,
    type question_type not null,
    prompt text not null check (char_length(prompt) >= 2),
    topic text not null default 'عام',
    points numeric(6, 2) not null default 1 check (points > 0),
    position int not null default 0
);
create index questions_quiz_idx on questions (quiz_id, position);

create table question_options (
    id uuid primary key default gen_random_uuid(),
    question_id uuid not null references questions (id) on delete cascade,
    label text not null,
    position int not null default 0
);
create index options_question_idx on question_options (question_id, position);

-- The answer key lives apart from questions so students can never read it (no RLS policy for students).
create table question_keys (
    question_id uuid primary key references questions (id) on delete cascade,
    correct_option_id uuid references question_options (id) on delete set null,
    accepted_answers text[] not null default '{}',
    keywords text[] not null default '{}',
    explanation text not null default ''   -- shown only after submission, via get_attempt_review
);

create table quiz_attempts (
    id uuid primary key default gen_random_uuid(),
    quiz_id uuid not null references quizzes (id) on delete cascade,
    user_id uuid not null references profiles (id) on delete cascade,
    status attempt_status not null default 'in_progress',
    started_at timestamptz not null default now(),
    submitted_at timestamptz,
    score numeric(8, 2),
    max_score numeric(8, 2),
    pct numeric(5, 2),
    topic_stats jsonb
);
create index attempts_user_idx on quiz_attempts (user_id, quiz_id);

create table quiz_answers (
    id uuid primary key default gen_random_uuid(),
    attempt_id uuid not null references quiz_attempts (id) on delete cascade,
    question_id uuid not null references questions (id) on delete cascade,
    option_id uuid references question_options (id) on delete set null,
    answer_text text,
    is_correct boolean,
    points_awarded numeric(6, 2) not null default 0,
    unique (attempt_id, question_id)
);

create table announcements (
    id uuid primary key default gen_random_uuid(),
    title text not null check (char_length(title) between 2 and 160),
    body text not null default '',
    image_path text,
    course_id uuid references courses (id) on delete cascade, -- null = all students
    status publish_status not null default 'draft',
    published_at timestamptz,
    author_id uuid not null references profiles (id),
    created_at timestamptz not null default now()
);

create table notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references profiles (id) on delete cascade,
    type notification_type not null,
    title text not null,
    body text not null default '',
    link text,
    read_at timestamptz,
    created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);

create table contact_messages (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) between 2 and 120),
    contact text not null check (char_length(contact) between 5 and 160),
    message text not null check (char_length(message) between 5 and 2000),
    created_at timestamptz not null default now()
);

-- updated_at helper
create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on profiles for each row execute function touch_updated_at();
create trigger courses_touch before update on courses for each row execute function touch_updated_at();
create trigger units_touch before update on units for each row execute function touch_updated_at();
create trigger lessons_touch before update on lessons for each row execute function touch_updated_at();
create trigger quizzes_touch before update on quizzes for each row execute function touch_updated_at();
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
-- Storage buckets and policies (Supabase only). Paths: thumbnails/<course_id>/..., resources/<resource_id>/..., lesson-media/<lesson_id>/...
insert into storage.buckets (id, name, public, allowed_mime_types) values
    ('thumbnails', 'thumbnails', true, null),
    ('resources', 'resources', false, array[
        'application/pdf', 'text/markdown', 'image/png', 'image/jpeg', 'image/webp',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]),
    ('lesson-media', 'lesson-media', false, null)
on conflict (id) do nothing;

create policy "thumbnails read" on storage.objects for select to anon, authenticated using (bucket_id = 'thumbnails');
create policy "staff write thumbnails" on storage.objects for all to authenticated using (bucket_id = 'thumbnails' and is_staff()) with check (bucket_id = 'thumbnails' and is_staff());

create policy "resources read" on storage.objects for select to authenticated using (
    bucket_id = 'resources' and (is_staff() or exists (
        select 1 from public.resources r where r.file_path = storage.objects.name and r.status = 'published' and (r.course_id is null or can_access_course(r.course_id)))));
create policy "staff write resources" on storage.objects for all to authenticated using (bucket_id = 'resources' and is_staff()) with check (bucket_id = 'resources' and is_staff());

create policy "lesson media read" on storage.objects for select to authenticated using (
    bucket_id = 'lesson-media' and (is_staff() or exists (
        select 1 from public.lessons l where (l.video_path = storage.objects.name or l.poster_path = storage.objects.name) and l.status = 'published'
            and (can_access_course(l.course_id) or l.is_free_preview))));
create policy "staff write lesson media" on storage.objects for all to authenticated using (bucket_id = 'lesson-media' and is_staff()) with check (bucket_id = 'lesson-media' and is_staff());


-- Keep quiz result notification links aligned with the student attempt route.
create or replace function public.normalize_quiz_result_notification_link()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.type = 'quiz_result'
     and new.link ~ '^/quizzes/[^/]+/result/[0-9a-fA-F-]{36}$' then
    new.link := '/dashboard/attempts/' || regexp_replace(new.link, '^.*/', '');
  end if;
  return new;
end;
$$;

drop trigger if exists normalize_quiz_result_notification_link on public.notifications;
create trigger normalize_quiz_result_notification_link
before insert or update of type, link on public.notifications
for each row
execute function public.normalize_quiz_result_notification_link();

update public.notifications
set link = '/dashboard/attempts/' || regexp_replace(link, '^.*/', '')
where type = 'quiz_result'
  and link ~ '^/quizzes/[^/]+/result/[0-9a-fA-F-]{36}$';


-- ABASS ACADEMY: secure student error box (students see only their own Arabic mistakes).
create or replace function public.student_error_box()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
    if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;
    select coalesce(jsonb_agg(jsonb_build_object(
        'attempt_id', a.id,
        'question_id', qu.id,
        'quiz_id', q.id,
        'quiz_title', q.title,
        'course_title', c.title,
        'grade', c.grade,
        'prompt', qu.prompt,
        'topic', qu.topic,
        'your_answer', coalesce(qa.answer_text, (select o.label from question_options o where o.id = qa.option_id)),
        'correct_answer', coalesce((select o.label from question_options o where o.id = k.correct_option_id), k.accepted_answers[1], array_to_string(k.keywords, ' / ')),
        'explanation', k.explanation,
        'submitted_at', a.submitted_at
    ) order by a.submitted_at desc, qu.position), '[]'::jsonb)
    into result
    from quiz_attempts a
    join quizzes q on q.id = a.quiz_id
    join courses c on c.id = q.course_id
    join quiz_answers qa on qa.attempt_id = a.id
    join questions qu on qu.id = qa.question_id
    left join question_keys k on k.question_id = qu.id
    where a.user_id = auth.uid()
      and a.status = 'submitted'
      and qa.is_correct = false
      and q.review_allowed = true
      and c.subject = 'اللغة العربية';
    return result;
end $$;
revoke all on function public.student_error_box() from public, anon, authenticated;
grant execute on function public.student_error_box() to authenticated;

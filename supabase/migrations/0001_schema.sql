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

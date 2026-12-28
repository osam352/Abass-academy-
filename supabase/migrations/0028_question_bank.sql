-- ABASS ACADEMY — بنك الأسئلة المركزي (0028)
-- جداول جديدة فقط. لا تلمس questions أو question_keys أو quiz_answers أو دوال التصحيح.
-- آمن للتشغيل أكثر من مرة.

-- ١) بنك الأسئلة
create table if not exists public.question_bank (
    id uuid primary key default gen_random_uuid(),
    grade text not null,
    subject text not null default 'اللغة العربية',
    term text not null default '',
    unit_title text not null default '',
    lesson_id uuid references public.lessons (id) on delete set null,
    lesson_title text not null default '',
    branch text not null default '',
    type text not null,
    prompt text not null check (char_length(prompt) between 2 and 4000),
    points numeric(6, 2) not null default 1 check (points > 0),
    difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
    skill text not null default '',
    status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'rejected')),
    explanation text not null default '',
    grading_mode text check (grading_mode is null or grading_mode in ('auto_option', 'auto_exact', 'auto_elements', 'auto_keywords', 'manual')),
    correct_option_position int check (correct_option_position is null or correct_option_position between 1 and 20),
    accepted_answers text[] not null default '{}',
    keywords text[] not null default '{}',
    required_elements text[] not null default '{}',
    source_book text not null default '',
    source_page text not null default '',
    source_quote text not null default '',
    source_verified boolean not null default false,
    fingerprint text not null default '',
    origin text not null default 'manual' check (origin in ('manual', 'import', 'ai', 'seed')),
    origin_ref text,
    created_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    reviewed_by uuid references public.profiles (id) on delete set null,
    reviewed_at timestamptz,
    review_note text not null default ''
);

create unique index if not exists question_bank_origin_ref_uniq on public.question_bank (origin_ref) where origin_ref is not null;
create index if not exists question_bank_filter_idx on public.question_bank (grade, branch, type, difficulty, status);
create index if not exists question_bank_lesson_idx on public.question_bank (lesson_id);
create index if not exists question_bank_fingerprint_idx on public.question_bank (fingerprint);

-- ٢) اختيارات السؤال
create table if not exists public.question_bank_options (
    question_id uuid not null references public.question_bank (id) on delete cascade,
    position int not null check (position between 1 and 20),
    label text not null check (char_length(label) between 1 and 500),
    primary key (question_id, position)
);

-- ٣) سجل التعديلات والاعتماد
create table if not exists public.question_bank_revisions (
    id uuid primary key default gen_random_uuid(),
    question_id uuid not null references public.question_bank (id) on delete cascade,
    action text not null check (action in ('create', 'update', 'status', 'import', 'delete')),
    actor uuid references public.profiles (id) on delete set null,
    note text not null default '',
    before jsonb,
    after jsonb,
    created_at timestamptz not null default now()
);
create index if not exists question_bank_rev_idx on public.question_bank_revisions (question_id, created_at desc);

-- ٤) النسخة الثابتة من السؤال وقت استخدامه في امتحان (تُكتب في مرحلة الربط بالاختبارات)
create table if not exists public.quiz_question_snapshots (
    id uuid primary key default gen_random_uuid(),
    quiz_id uuid not null references public.quizzes (id) on delete cascade,
    bank_question_id uuid references public.question_bank (id) on delete set null,
    question_id uuid references public.questions (id) on delete set null,
    position int not null default 0,
    content jsonb not null,
    created_at timestamptz not null default now()
);
create index if not exists quiz_question_snapshots_quiz_idx on public.quiz_question_snapshots (quiz_id, position);
create index if not exists quiz_question_snapshots_bank_idx on public.quiz_question_snapshots (bank_question_id);

-- ٥) بصمة النص + وقت التحديث + بصمة الاعتماد
create or replace function public.question_bank_stamp() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
    new.prompt := btrim(new.prompt);
    new.fingerprint := md5(public.norm_ar(new.prompt));
    new.updated_at := now();
    return new;
end $$;

drop trigger if exists question_bank_stamp_t on public.question_bank;
create trigger question_bank_stamp_t before insert or update on public.question_bank
for each row execute function public.question_bank_stamp();

create or replace function public.question_bank_review_stamp() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
    if new.status = 'approved' then
        if tg_op = 'INSERT' or old.status is distinct from 'approved' then
            new.reviewed_at := coalesce(new.reviewed_at, now());
            new.reviewed_by := coalesce(new.reviewed_by, auth.uid());
        end if;
    elsif tg_op = 'UPDATE' and old.status = 'approved' then
        new.reviewed_at := null;
        new.reviewed_by := null;
    end if;
    return new;
end $$;

drop trigger if exists question_bank_review_stamp_t on public.question_bank;
create trigger question_bank_review_stamp_t before insert or update on public.question_bank
for each row execute function public.question_bank_review_stamp();

-- ٦) تشابه الأسئلة: نسبة الكلمات المشتركة بعد التطبيع
create or replace function public.bank_word_overlap(a text, b text) returns numeric
language sql immutable set search_path = pg_catalog, public as $$
    with wa as (
        select array_agg(distinct w) as ws from unnest(string_to_array(public.norm_ar(a), ' ')) w where length(w) > 1
    ), wb as (
        select array_agg(distinct w) as ws from unnest(string_to_array(public.norm_ar(b), ' ')) w where length(w) > 1
    )
    select case
        when coalesce(array_length(wa.ws, 1), 0) = 0 or coalesce(array_length(wb.ws, 1), 0) = 0 then 0::numeric
        else (
            select count(*)::numeric from (
                select unnest(wa.ws) intersect select unnest(wb.ws)
            ) shared
        ) / greatest(array_length(wa.ws, 1), array_length(wb.ws, 1))::numeric
    end
    from wa, wb
$$;

create or replace function public.bank_find_similar(p_prompt text, p_limit int default 5)
returns table (id uuid, prompt text, lesson_title text, status text, score numeric)
language sql stable security definer set search_path = pg_catalog, private, public, auth as $$
    select q.id, q.prompt, q.lesson_title, q.status, public.bank_word_overlap(q.prompt, p_prompt) as score
    from public.question_bank q
    where private.is_staff()
      and public.bank_word_overlap(q.prompt, p_prompt) >= 0.6
    order by score desc
    limit least(coalesce(p_limit, 5), 20)
$$;

-- ٧) الصلاحيات: المعلمون والإدارة فقط، والطالب لا يرى البنك ولا مفاتيحه
alter table public.question_bank enable row level security;
alter table public.question_bank_options enable row level security;
alter table public.question_bank_revisions enable row level security;
alter table public.quiz_question_snapshots enable row level security;

drop policy if exists question_bank_staff on public.question_bank;
create policy question_bank_staff on public.question_bank for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

drop policy if exists question_bank_options_staff on public.question_bank_options;
create policy question_bank_options_staff on public.question_bank_options for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

drop policy if exists question_bank_revisions_staff on public.question_bank_revisions;
create policy question_bank_revisions_staff on public.question_bank_revisions for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

drop policy if exists quiz_question_snapshots_staff on public.quiz_question_snapshots;
create policy quiz_question_snapshots_staff on public.quiz_question_snapshots for all to authenticated
    using (private.is_staff()) with check (private.is_staff());

revoke all on public.question_bank from anon;
revoke all on public.question_bank_options from anon;
revoke all on public.question_bank_revisions from anon;
revoke all on public.quiz_question_snapshots from anon;
grant select, insert, update, delete on public.question_bank to authenticated;
grant select, insert, update, delete on public.question_bank_options to authenticated;
grant select, insert, update, delete on public.question_bank_revisions to authenticated;
grant select, insert, update, delete on public.quiz_question_snapshots to authenticated;

revoke all on function public.bank_word_overlap(text, text) from public, anon;
revoke all on function public.bank_find_similar(text, int) from public, anon;
grant execute on function public.bank_word_overlap(text, text) to authenticated;
grant execute on function public.bank_find_similar(text, int) to authenticated;

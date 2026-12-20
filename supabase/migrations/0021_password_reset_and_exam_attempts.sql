-- ABASS ACADEMY — سدّ فجوات المخطط (0021)
-- يُغلق الانحراف بين الريبو وقاعدة البيانات الحية:
--   ١) جدول password_reset_requests (كان موجودًا في القاعدة فقط، بدون صلاحيات → استعادة كلمة المرور معطلة)
--   ٢) جدول exam_attempts (كان موجودًا في القاعدة فقط، بدون صلاحيات → نتائج اختبار النحو لا تُحفظ)
--   ٣) تثبيت صلاحية إرسال فورم «تواصل معنا» للزائر (anon) حتى لا تعود الفجوة لو تغيّرت الصلاحيات
-- آمن لو اتنفذ أكثر من مرة. مفيش أي حذف أو تعديل لبيانات موجودة.
-- يفترض أن الميجريشنز 0001–0020 مطبقة (منها 0007 اللي أنشأ schema private ودالة private.is_admin).

-- ============ ١) طلبات استعادة كلمة المرور ============
create table if not exists public.password_reset_requests (
    id uuid primary key default gen_random_uuid(),
    full_name text not null,
    phone text not null,
    status text not null default 'pending',
    created_at timestamptz not null default now(),
    reviewed_at timestamptz,
    reviewed_by uuid references auth.users (id) on delete set null
);

-- لو الجدول موجود بالفعل بناقص عمود، نضيفه
alter table public.password_reset_requests add column if not exists full_name text;
alter table public.password_reset_requests add column if not exists phone text;
alter table public.password_reset_requests add column if not exists status text default 'pending';
alter table public.password_reset_requests add column if not exists created_at timestamptz default now();
alter table public.password_reset_requests add column if not exists reviewed_at timestamptz;
alter table public.password_reset_requests add column if not exists reviewed_by uuid;

create index if not exists password_reset_requests_status_idx
    on public.password_reset_requests (status, created_at desc);

alter table public.password_reset_requests enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on public.password_reset_requests to anon, authenticated;
grant select, update on public.password_reset_requests to authenticated;

drop policy if exists password_reset_insert on public.password_reset_requests;
create policy password_reset_insert on public.password_reset_requests
    for insert to anon, authenticated with check (true);

drop policy if exists password_reset_select on public.password_reset_requests;
create policy password_reset_select on public.password_reset_requests
    for select to authenticated using (private.is_admin());

drop policy if exists password_reset_update on public.password_reset_requests;
create policy password_reset_update on public.password_reset_requests
    for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- ============ ٢) نتائج الاختبارات المستقلة ============
create table if not exists public.exam_attempts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    exam_slug text not null,
    exam_title text not null,
    grade text,
    score int not null default 0,
    max_score int not null default 0,
    pct numeric(5, 2) not null default 0,
    answers jsonb not null default '{}'::jsonb,
    topic_stats jsonb not null default '{}'::jsonb,
    submitted_at timestamptz not null default now()
);

alter table public.exam_attempts add column if not exists exam_slug text;
alter table public.exam_attempts add column if not exists exam_title text;
alter table public.exam_attempts add column if not exists grade text;
alter table public.exam_attempts add column if not exists score int default 0;
alter table public.exam_attempts add column if not exists max_score int default 0;
alter table public.exam_attempts add column if not exists pct numeric(5, 2) default 0;
alter table public.exam_attempts add column if not exists answers jsonb default '{}'::jsonb;
alter table public.exam_attempts add column if not exists topic_stats jsonb default '{}'::jsonb;
alter table public.exam_attempts add column if not exists submitted_at timestamptz default now();

create index if not exists exam_attempts_user_idx
    on public.exam_attempts (user_id, submitted_at desc);
create index if not exists exam_attempts_recent_idx
    on public.exam_attempts (submitted_at desc);

alter table public.exam_attempts enable row level security;

grant select, insert on public.exam_attempts to authenticated;

drop policy if exists exam_attempts_insert_own on public.exam_attempts;
create policy exam_attempts_insert_own on public.exam_attempts
    for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists exam_attempts_select on public.exam_attempts;
create policy exam_attempts_select on public.exam_attempts
    for select to authenticated
    using (user_id = (select auth.uid()) or private.is_admin());

drop policy if exists exam_attempts_delete_admin on public.exam_attempts;
create policy exam_attempts_delete_admin on public.exam_attempts
    for delete to authenticated using (private.is_admin());

-- ============ ٣) فورم «تواصل معنا» للزائر ============
grant insert on public.contact_messages to anon, authenticated;

drop policy if exists contact_insert on public.contact_messages;
create policy contact_insert on public.contact_messages
    for insert to anon, authenticated with check (true);

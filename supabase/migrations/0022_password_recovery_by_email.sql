-- ABASS ACADEMY — استعادة كلمة المرور بالبريد + رقم هاتف الطالب عند التسجيل (0022)
-- آمن لو اتنفذ أكثر من مرة. مفيش أي حذف أو تعديل لبيانات موجودة.
-- يُطبَّق بعد 0021 (اللي فيه جدول password_reset_requests وصلاحياته).

-- ============ ١) طلبات الاستعادة بقت بالبريد ============
alter table public.password_reset_requests add column if not exists email text;

-- الطلب بقى ممكن يتسجل بالبريد بس، فالاسم والتليفون بقوا اختياريين
alter table public.password_reset_requests alter column full_name drop not null;
alter table public.password_reset_requests alter column phone drop not null;

create index if not exists password_reset_requests_email_idx
    on public.password_reset_requests (lower(email));

-- ============ ٢) رقم هاتف الطالب عند التسجيل ============
-- نفس الدالة من 0015 مع إضافة حفظ رقم الهاتف اللي جاي من فورم التسجيل.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  g text := new.raw_user_meta_data ->> 'grade';
  p text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g');
begin
  insert into public.profiles (id, full_name, grade, phone, is_active)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when g in (
      'الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي',
      'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'
    ) then g end,
    case when p ~ '^[0-9+]{8,15}$' then p end,
    false
  );
  return new;
end;
$$;

alter function public.handle_new_user() set search_path = pg_catalog, public;

-- ============ ٣) بريد المستخدم في ملفه الشخصي ============
-- بيفيد إشعار الإدارة عند التسجيل، وبريد التفعيل، ومطابقة طلبات الاستعادة بالبريد.
alter table public.profiles add column if not exists email text;

update public.profiles p
   set email = u.email
  from auth.users u
 where u.id = p.id
   and p.email is distinct from u.email;

-- تحديث دالة إنشاء الملف الشخصي عشان تحفظ البريد كمان
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  g text := new.raw_user_meta_data ->> 'grade';
  p text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g');
begin
  insert into public.profiles (id, full_name, grade, phone, email, is_active)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when g in (
      'الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي',
      'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'
    ) then g end,
    case when p ~ '^[0-9+]{8,15}$' then p end,
    new.email,
    false
  );
  return new;
end;
$$;

alter function public.handle_new_user() set search_path = pg_catalog, public;

-- ============ ٤) تفعيل الحسابات الجديدة: تلقائي أو بموافقة ============
create table if not exists public.app_settings (
    key text primary key,
    value text not null,
    updated_at timestamptz not null default now()
);

insert into public.app_settings (key, value)
values ('auto_activate_signups', 'true')
on conflict (key) do nothing;

alter table public.app_settings enable row level security;

grant select on public.app_settings to anon, authenticated;
grant insert, update on public.app_settings to authenticated;

drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
    for select to anon, authenticated using (true);

drop policy if exists app_settings_write on public.app_settings;
create policy app_settings_write on public.app_settings
    for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- دالة إنشاء الملف الشخصي بقت تقرأ الإعداد: تلقائي = الحساب نشط فورًا.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  g text := new.raw_user_meta_data ->> 'grade';
  p text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g');
  auto_active boolean := coalesce((select value from public.app_settings where key = 'auto_activate_signups'), 'true') <> 'false';
begin
  insert into public.profiles (id, full_name, grade, phone, email, is_active)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when g in (
      'الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي',
      'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'
    ) then g end,
    case when p ~ '^[0-9+]{8,15}$' then p end,
    new.email,
    auto_active
  );
  return new;
end;
$$;

alter function public.handle_new_user() set search_path = pg_catalog, public;

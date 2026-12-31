-- ABASS ACADEMY — 0035: حسابات الطلاب اللي بتتسجل برقم الفون بتتفعّل على طول.
--
-- الهدف: الطالب يسجّل برقم الفون وكلمة السر ويدخل فورًا من غير انتظار موافقة.
-- أي تسجيل تاني (بالإيميل، أو أي حساب قديم) بيفضل زي ما هو: is_active = false لحد ما الإدارة تفعّله.
--
-- آمن للتشغيل أكثر من مرة. مفيش أي تعديل على بيانات موجودة.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  g text := new.raw_user_meta_data ->> 'grade';
  p text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g');
  is_phone_signup boolean := lower(coalesce(new.raw_user_meta_data ->> 'phone_signup', 'false')) = 'true';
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
    is_phone_signup
  );
  return new;
end;
$$;

alter function public.handle_new_user() set search_path = pg_catalog, public;

-- تحقق بعد التنفيذ (المفروض يرجّع سطر واحد):
-- select pg_get_functiondef('public.handle_new_user()'::regprocedure) like '%is_phone_signup%';

-- New public student signups remain inactive until an administrator reviews and activates them.
-- Admin-created accounts are explicitly activated by the protected admin-create-student function.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  g text := new.raw_user_meta_data ->> 'grade';
begin
  insert into public.profiles (id, full_name, grade, is_active)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when g in (
      'الصف الأول الابتدائي', 'الصف الثاني الابتدائي', 'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي', 'الصف الخامس الابتدائي', 'الصف السادس الابتدائي',
      'الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'
    ) then g end,
    false
  );
  return new;
end;
$$;

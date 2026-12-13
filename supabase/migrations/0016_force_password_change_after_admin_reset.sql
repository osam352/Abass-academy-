-- Force students who receive an administrator-issued temporary password to replace it before using the academy.
alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

-- Only an administrator (or trusted server-side SQL/service role) may set or clear this flag directly.
create or replace function public.guard_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, private, public, auth
as $$
begin
  if auth.uid() is not null
     and not private.is_admin()
     and (
       new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.must_change_password is distinct from old.must_change_password
       or new.id <> old.id
     ) then
    raise exception 'غير مسموح بتغيير الدور أو حالة الحساب أو إعدادات كلمة المرور';
  end if;
  return new;
end;
$$;

-- Students can clear their own flag only after successfully changing their Auth password in the app.
create or replace function public.complete_password_change()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول';
  end if;
  update public.profiles
     set must_change_password = false
   where id = auth.uid();
end;
$$;

revoke all on function public.complete_password_change() from public, anon;
grant execute on function public.complete_password_change() to authenticated;

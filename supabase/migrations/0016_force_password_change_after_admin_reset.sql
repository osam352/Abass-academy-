-- Force students who receive an administrator-issued temporary password to replace it before using the academy.
alter table public.profiles
  add column if not exists must_change_password boolean not null default false,
  add column if not exists password_change_auth_updated_at timestamptz;

-- A student may clear the flag only after Supabase Auth records a password update
-- newer than the timestamp captured when the administrator issued the temporary password.
create or replace function public.guard_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, private, public, auth
as $$
declare
  auth_updated_at timestamptz;
begin
  if auth.uid() is not null and not private.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.id <> old.id then
      raise exception 'غير مسموح بتغيير الدور أو حالة الحساب';
    end if;

    if new.must_change_password is distinct from old.must_change_password then
      if new.must_change_password then
        raise exception 'لا يمكن للطالب تفعيل أو تعديل إعدادات كلمة المرور';
      end if;

      select u.updated_at into auth_updated_at
        from auth.users u
       where u.id = old.id;

      if old.must_change_password is not true
         or old.password_change_auth_updated_at is null
         or auth_updated_at is null
         or auth_updated_at <= old.password_change_auth_updated_at then
        raise exception 'يجب تغيير كلمة المرور المؤقتة أولًا';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- Admin-only action: capture the Auth timestamp immediately after the temporary password is set.
create or replace function public.require_password_change(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, private, public, auth
as $$
declare
  auth_updated_at timestamptz;
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'غير مسموح';
  end if;

  select u.updated_at into auth_updated_at
    from auth.users u
   where u.id = p_user_id;

  if auth_updated_at is null then
    raise exception 'حساب الطالب غير موجود';
  end if;

  update public.profiles
     set must_change_password = true,
         password_change_auth_updated_at = auth_updated_at
   where id = p_user_id
     and role = 'student';

  if not found then
    raise exception 'لم يتم العثور على حساب طالب مطابق';
  end if;
end;
$$;

-- Clear the gate only when the Auth user record has changed since the admin-issued temporary password.
create or replace function public.complete_password_change()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  required boolean;
  required_at timestamptz;
  auth_updated_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول';
  end if;

  select p.must_change_password, p.password_change_auth_updated_at
    into required, required_at
    from public.profiles p
   where p.id = auth.uid();

  if not found then
    raise exception 'حساب الطالب غير موجود';
  end if;

  if not required then
    return;
  end if;

  select u.updated_at into auth_updated_at
    from auth.users u
   where u.id = auth.uid();

  if required_at is null or auth_updated_at is null or auth_updated_at <= required_at then
    raise exception 'غيّر كلمة المرور المؤقتة أولًا';
  end if;

  update public.profiles
     set must_change_password = false,
         password_change_auth_updated_at = null
   where id = auth.uid();
end;
$$;

revoke all on function public.require_password_change(uuid) from public, anon;
revoke all on function public.complete_password_change() from public, anon;
grant execute on function public.require_password_change(uuid) to authenticated;
grant execute on function public.complete_password_change() to authenticated;

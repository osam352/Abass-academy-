-- ABASS ACADEMY — فرض تغيير كلمة المرور المؤقتة عند أول دخول
alter table public.profiles
  add column if not exists must_change_password boolean not null default false;

create or replace function private.complete_password_change()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private
as $$
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول';
  end if;
  update public.profiles
     set must_change_password = false,
         updated_at = now()
   where id = auth.uid();
  if not found then
    raise exception 'ملف المستخدم غير موجود';
  end if;
end;
$$;

revoke all on function private.complete_password_change() from public, anon;
grant execute on function private.complete_password_change() to authenticated;

create or replace function public.complete_password_change()
returns void
language plpgsql
security invoker
set search_path = pg_catalog, private
as $$
begin
  perform private.complete_password_change();
end;
$$;

revoke all on function public.complete_password_change() from public, anon;
grant execute on function public.complete_password_change() to authenticated;

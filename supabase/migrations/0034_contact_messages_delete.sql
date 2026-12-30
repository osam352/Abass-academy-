-- حذف رسائل «تواصل معنا» من لوحة الإدارة.
-- الجدول كان فيه سياسات إدخال وقراءة بس، فمفيش طريقة للمدير يمسح رسالة من الواجهة.
create or replace function public.admin_delete_contact_message(target uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
begin
  if not is_admin() then
    raise exception 'غير مسموح';
  end if;
  delete from public.contact_messages where id = target;
end $$;

grant execute on function public.admin_delete_contact_message(uuid) to authenticated;

-- Break the units <-> lessons RLS dependency for free-preview visibility.
-- The helper reads lesson metadata as the migration owner, avoiding recursive RLS evaluation.
create or replace function private.unit_has_free_preview_lesson(p_unit_id uuid, p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select exists (
    select 1
    from public.lessons l
    where l.unit_id = p_unit_id
      and l.course_id = p_course_id
      and l.status = 'published'::public.publish_status
      and l.is_free_preview = true
      and auth.uid() is not null
  );
$function$;

revoke all on function private.unit_has_free_preview_lesson(uuid, uuid) from public, anon;
grant execute on function private.unit_has_free_preview_lesson(uuid, uuid) to authenticated;

drop policy if exists units_select on public.units;
create policy units_select on public.units
for select to authenticated
using (
  private.can_manage_course(course_id)
  or (
    status = 'published'::public.publish_status
    and private.can_access_course(course_id)
  )
  or (
    status = 'published'::public.publish_status
    and exists (
      select 1 from public.courses c
      where c.id = units.course_id
        and c.status = 'published'::public.publish_status
    )
    and private.unit_has_free_preview_lesson(id, course_id)
  )
);

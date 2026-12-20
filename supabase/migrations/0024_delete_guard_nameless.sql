-- ABASS ACADEMY — تشديد تأكيد الحذف للحسابات بدون اسم (0024)
-- المشكلة: حساب اسمه فاضي كان ممكن يتأكد حذفه بخانة فاضية.
-- الحل: الحساب اللي مالوش اسم يتأكد بكتابة بريده بالظبط.
-- آمن لو اتنفذ أكثر من مرة.

create or replace function public.admin_delete_student(target uuid, confirm_name text, reason text default null)
returns public.account_deletions
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    p public.profiles;
    log_row public.account_deletions;
    c_enroll int := 0;
    c_progress int := 0;
    c_attempts int := 0;
    c_notif int := 0;
    c_exam int := 0;
    caller_email text;
    typed text := lower(btrim(coalesce(confirm_name, '')));
    actual_name text := lower(btrim(coalesce(p.full_name, '')));
begin
    if not private.is_admin() then
        raise exception 'الحذف متاح لمدير المنصة فقط';
    end if;
    if target = auth.uid() then
        raise exception 'مينفعش تمسح حسابك انت';
    end if;

    select * into p from public.profiles where id = target;
    if p.id is null then
        raise exception 'الحساب غير موجود';
    end if;
    if p.role = 'admin' then
        raise exception 'مينفعش تمسح حساب مدير من الشاشة دي';
    end if;

    actual_name := lower(btrim(coalesce(p.full_name, '')));
    if actual_name = '' then
        -- حساب بدون اسم: التأكيد بيبقى بكتابة بريد الحساب بالظبط، ومينفعش خانة فاضية.
        if typed = '' or lower(btrim(coalesce(p.email, ''))) <> typed then
            raise exception 'الحساب بدون اسم — اكتب بريد الحساب بالظبط لتأكيد الحذف';
        end if;
    else
        if typed <> actual_name then
            raise exception 'لازم تكتب اسم الطالب بالظبط لتأكيد الحذف';
        end if;
    end if;

    if exists (select 1 from public.courses where teacher_id = target)
       or exists (select 1 from public.announcements where author_id = target) then
        raise exception 'الحساب مرتبط بكورسات أو إعلانات. انقل ملكيتها الأول قبل الحذف';
    end if;

    select count(*) into c_enroll from public.course_enrollments where user_id = target;
    select count(*) into c_progress from public.lesson_progress where user_id = target;
    select count(*) into c_attempts from public.quiz_attempts where user_id = target;
    select count(*) into c_notif from public.notifications where user_id = target;
    select count(*) into c_exam from public.exam_attempts where user_id = target;

    select email into caller_email from auth.users where id = auth.uid();

    insert into public.account_deletions (
        deleted_user_id, full_name, email, grade, role,
        enrollments, progress_rows, attempts, notifications, exam_attempts,
        deleted_by, deleted_by_email, reason
    ) values (
        target, p.full_name, p.email, p.grade, p.role::text,
        c_enroll, c_progress, c_attempts, c_notif, c_exam,
        auth.uid(), caller_email, nullif(btrim(coalesce(reason, '')), '')
    ) returning * into log_row;

    delete from auth.users where id = target;
    return log_row;
end;
$$;

revoke all on function public.admin_delete_student(uuid, text, text) from public, anon;
grant execute on function public.admin_delete_student(uuid, text, text) to authenticated;

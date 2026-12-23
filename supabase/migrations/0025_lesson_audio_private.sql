-- 0025: إغلاق مخزن الصوت على غير المسجلين
-- شغّل هذا الملف مرة واحدة في Supabase SQL Editor.
-- الغرض: يبقى مخزن lesson-audio خاص (public = false)، والقراءة للمسجلين فقط عبر روابط موقّعة.
-- بدون كده أي حد عنده الرابط العام القديم يقدر ينزّل التسجيل من غير تسجيل دخول.

update storage.buckets
set public = false
where id = 'lesson-audio';

-- القراءة تبقى للمسجلين فقط (مش للـanon)، والتشغيل للطالب من رابط موقّع.
drop policy if exists "lesson audio read" on storage.objects;
create policy "lesson audio read" on storage.objects
    for select to authenticated
    using (bucket_id = 'lesson-audio');

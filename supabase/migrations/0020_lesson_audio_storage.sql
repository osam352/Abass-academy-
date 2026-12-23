-- 0020: مخزن الصوت الدائم لتسجيلات الدروس (استوديو الصوت)
-- شغّل هذا الملف مرة واحدة في Supabase SQL Editor، أو ادمجه في setup_all.sql.
-- الغرض: إنشاء مخزن lesson-audio الخاص + سياسات الرفع والقراءة والحذف.
-- المخزن خاص: الطالب المسجل يشغّل الصوت من رابط موقّع، ومفيش وصول عام للملفات.
-- بدون هذا الملف يفشل رفع الصوت برسالة «Bucket not found».

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'lesson-audio',
    'lesson-audio',
    false,
    31457280,
    array['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav']
)
on conflict (id) do update
    set public = false,
        file_size_limit = 31457280,
        allowed_mime_types = array['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav'];

-- قراءة للمسجلين فقط: الصوت بيشتغل للطالب من رابط موقّع مؤقت، ومفيش وصول بالـanon key.
drop policy if exists "lesson audio read" on storage.objects;
create policy "lesson audio read" on storage.objects
    for select to authenticated
    using (bucket_id = 'lesson-audio');

-- الرفع والاستبدال والحذف للمعلمين والإدارة فقط.
drop policy if exists "staff write lesson audio" on storage.objects;
create policy "staff write lesson audio" on storage.objects
    for all to authenticated
    using (bucket_id = 'lesson-audio' and private.is_staff())
    with check (bucket_id = 'lesson-audio' and private.is_staff());

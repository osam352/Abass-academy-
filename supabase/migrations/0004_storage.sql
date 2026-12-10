-- Storage buckets and policies (Supabase only). Paths: thumbnails/<course_id>/..., resources/<resource_id>/..., lesson-media/<lesson_id>/...
insert into storage.buckets (id, name, public, allowed_mime_types) values
    ('thumbnails', 'thumbnails', true, null),
    ('resources', 'resources', false, array[
        'application/pdf', 'text/markdown', 'image/png', 'image/jpeg', 'image/webp',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]),
    ('lesson-media', 'lesson-media', false, null)
on conflict (id) do nothing;

create policy "thumbnails read" on storage.objects for select to anon, authenticated using (bucket_id = 'thumbnails');
create policy "staff write thumbnails" on storage.objects for all to authenticated using (bucket_id = 'thumbnails' and is_staff()) with check (bucket_id = 'thumbnails' and is_staff());

create policy "resources read" on storage.objects for select to authenticated using (
    bucket_id = 'resources' and (is_staff() or exists (
        select 1 from public.resources r where r.file_path = storage.objects.name and r.status = 'published' and (r.course_id is null or can_access_course(r.course_id)))));
create policy "staff write resources" on storage.objects for all to authenticated using (bucket_id = 'resources' and is_staff()) with check (bucket_id = 'resources' and is_staff());

create policy "lesson media read" on storage.objects for select to authenticated using (
    bucket_id = 'lesson-media' and (is_staff() or exists (
        select 1 from public.lessons l where (l.video_path = storage.objects.name or l.poster_path = storage.objects.name) and l.status = 'published'
            and (can_access_course(l.course_id) or l.is_free_preview))));
create policy "staff write lesson media" on storage.objects for all to authenticated using (bucket_id = 'lesson-media' and is_staff()) with check (bucket_id = 'lesson-media' and is_staff());

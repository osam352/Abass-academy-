import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 30 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav' };

export async function POST(request: Request) {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    if (!isStaffProfile(profile)) return NextResponse.json({ error: 'ليس لديك صلاحية رفع الملفات الصوتية.' }, { status: 403 });

    const body = await request.json();
    const lessonId = String(body.lessonId || '');
    const action = String(body.action || '');
    if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return NextResponse.json({ error: 'معرّف الدرس غير صحيح.' }, { status: 400 });

    const s = db();
    const { data: lesson, error: lessonError } = await s.from('lessons').select('id,course_id').eq('id', lessonId).maybeSingle();
    if (lessonError || !lesson) return NextResponse.json({ error: 'لم يتم العثور على الدرس.' }, { status: 404 });
    if (profile.role !== 'admin') {
      const { data: ownedCourse } = await s.from('courses').select('id').eq('id', lesson.course_id).eq('teacher_id', user.id).maybeSingle();
      if (!ownedCourse) return NextResponse.json({ error: 'يمكنك رفع الصوت لدروس كورساتك فقط.' }, { status: 403 });
    }

    if (action === 'sign') {
      const fileName = String(body.fileName || '');
      const size = Number(body.size);
      const ext = fileName.split('.').pop()?.toLowerCase() || '';
      const expectedMime = MIME_BY_EXT[ext];
      const contentType = String(body.contentType || '');
      if (!expectedMime || contentType !== expectedMime) return NextResponse.json({ error: 'الصيغ المسموح بها: MP3 وWAV.' }, { status: 400 });
      if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) return NextResponse.json({ error: 'حجم الملف الصوتي يجب ألا يتجاوز 30 ميجابايت.' }, { status: 400 });
      const path = lessonId + '/' + randomUUID() + '.' + ext;
      const { data, error } = await s.storage.from('lesson-audio').createSignedUploadUrl(path);
      if (error || !data) return NextResponse.json({ error: error?.message || 'تعذّر تجهيز رفع الصوت.' }, { status: 500 });
      return NextResponse.json({ path: data.path, token: data.token });
    }

    if (action === 'finish') {
      const path = String(body.path || '');
      const prefix = lessonId + '/';
      const fileName = path.startsWith(prefix) ? path.slice(prefix.length) : '';
      const parts = fileName.split('.');
      if (parts.length !== 2 || !/^[0-9a-f-]{36}$/i.test(parts[0]) || !['mp3', 'wav'].includes(parts[1].toLowerCase())) {
        return NextResponse.json({ error: 'مسار الملف الصوتي غير صالح.' }, { status: 400 });
      }
      const { data: uploadedFiles, error: storageReadError } = await s.storage.from('lesson-audio').list(lessonId, { search: fileName });
      if (storageReadError || !uploadedFiles?.some((file: any) => file.name === fileName)) return NextResponse.json({ error: 'لم نعثر على الملف المرفوع. أعد الرفع ثم حاول الربط.' }, { status: 400 });
      const { data: publicData } = s.storage.from('lesson-audio').getPublicUrl(path);
      const { error } = await s.from('lessons').update({ audio_url: publicData.publicUrl }).eq('id', lessonId);
      if (error) return NextResponse.json({ error: 'تم رفع الملف لكن تعذّر ربطه بالدرس: ' + error.message }, { status: 500 });
      return NextResponse.json({ ok: true, audio_url: publicData.publicUrl });
    }

    return NextResponse.json({ error: 'طلب غير معروف.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}

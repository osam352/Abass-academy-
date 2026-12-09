import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 100 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
};

export async function POST(request: Request) {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) {
      return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    }
    if (!isStaffProfile(profile)) {
      return NextResponse.json({ error: 'ليس لديك صلاحية رفع الفيديوهات.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'بيانات الطلب غير صالحة.' }, { status: 400 });
    }
    const lessonId = String(body.lessonId || '');
    const action = String(body.action || '');
    if (!lessonId) return NextResponse.json({ error: 'معرّف الدرس غير صحيح.' }, { status: 400 });
    if (action !== 'sign' && action !== 'finish') {
      return NextResponse.json({ error: 'طلب غير معروف.' }, { status: 400 });
    }

    const s = db();
    const { data: lesson, error: lessonError } = await s
      .from('lessons').select('id, course_id').eq('id', lessonId).maybeSingle();
    if (lessonError || !lesson) {
      return NextResponse.json({ error: 'لم يتم العثور على الدرس.' }, { status: 404 });
    }

    // Staff may only upload media to courses they own; admins may manage every course.
    if (profile.role !== 'admin') {
      const { data: course, error: courseError } = await s
        .from('courses').select('id, teacher_id').eq('id', lesson.course_id).maybeSingle();
      if (courseError || !course || course.teacher_id !== user.id) {
        return NextResponse.json({ error: 'لا تملك صلاحية إدارة فيديوهات هذا الدرس.' }, { status: 403 });
      }
    }

    if (action === 'sign') {
      const fileName = String(body.fileName || '');
      const size = Number(body.size);
      const ext = fileName.split('.').pop()?.toLowerCase() || '';
      const expectedMime = MIME_BY_EXT[ext];
      if (!expectedMime || String(body.contentType || '') !== expectedMime) {
        return NextResponse.json({ error: 'الصيغ المسموح بها: MP4 وWebM وMOV.' }, { status: 400 });
      }
      if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) {
        return NextResponse.json({ error: 'حجم الفيديو يجب ألا يتجاوز 100 ميجابايت.' }, { status: 400 });
      }
      const path = `${lessonId}/${randomUUID()}.${ext}`;
      const { data, error } = await s.storage.from('lesson-media').createSignedUploadUrl(path);
      if (error || !data) {
        return NextResponse.json({ error: 'تعذّر تجهيز رفع الفيديو. تحقق من إعدادات مساحة التخزين.' }, { status: 500 });
      }
      return NextResponse.json({ path: data.path, token: data.token });
    }

    const path = String(body.path || '');
    if (!path.startsWith(`${lessonId}/`) || path.includes('..') || path.includes('\\\\')) {
      return NextResponse.json({ error: 'مسار الفيديو غير صالح.' }, { status: 400 });
    }
    const { error } = await s.from('lessons')
      .update({ video_path: path, video_url: null })
      .eq('id', lessonId);
    if (error) {
      return NextResponse.json({ error: 'تعذّر ربط الفيديو بالدرس. تحقق من صلاحيات الدرس.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'حدث خطأ غير متوقع أثناء معالجة الفيديو.' }, { status: 500 });
  }
}

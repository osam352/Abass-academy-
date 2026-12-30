import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 100 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };


export async function GET() {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    if (!isStaffProfile(profile)) return NextResponse.json({ error: 'ليس لديك صلاحية الوصول إلى الدروس.' }, { status: 403 });
    const s = db();
    let coursesQuery = s.from('courses').select('id,title,grade').order('title');
    if (profile.role !== 'admin') coursesQuery = coursesQuery.eq('teacher_id', user.id);
    const { data: courses, error: coursesError } = await coursesQuery;
    if (coursesError) return NextResponse.json({ error: coursesError.message }, { status: 500 });
    const courseIds = (courses || []).map((course: any) => course.id);
    if (!courseIds.length) return NextResponse.json({ courses: [], lessons: [] });
    const { data: lessons, error: lessonsError } = await s.from('lessons').select('id,title,course_id,video_path,video_url,status').in('course_id', courseIds).order('position');
    if (lessonsError) return NextResponse.json({ error: lessonsError.message }, { status: 500 });
    return NextResponse.json({ courses: courses || [], lessons: lessons || [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, profile } = await session();
    if (!user || !profile || !isActive(profile)) return NextResponse.json({ error: 'سجّل الدخول بحساب نشط أولًا.' }, { status: 401 });
    if (!isStaffProfile(profile)) return NextResponse.json({ error: 'ليس لديك صلاحية رفع الفيديوهات.' }, { status: 403 });
    const body = await request.json();
    const lessonId = String(body.lessonId || '');
    const action = String(body.action || '');
    if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return NextResponse.json({ error: 'معرّف الدرس غير صحيح.' }, { status: 400 });

    const s = db();
    const { data: lesson, error: lessonError } = await s.from('lessons').select('id,course_id').eq('id', lessonId).maybeSingle();
    if (lessonError || !lesson) return NextResponse.json({ error: 'لم يتم العثور على الدرس.' }, { status: 404 });
    if (profile.role !== 'admin') {
      const { data: ownedCourse } = await s.from('courses').select('id').eq('id', lesson.course_id).eq('teacher_id', user.id).maybeSingle();
      if (!ownedCourse) return NextResponse.json({ error: 'يمكنك رفع الفيديوهات لدروس كورساتك فقط.' }, { status: 403 });
    }

    if (action === 'sign') {
      const fileName = String(body.fileName || '');
      const size = Number(body.size);
      const ext = fileName.split('.').pop()?.toLowerCase() || '';
      const expectedMime = MIME_BY_EXT[ext];
      if (!expectedMime || String(body.contentType || '') !== expectedMime) return NextResponse.json({ error: 'الصيغ المسموح بها: MP4 وWebM وMOV.' }, { status: 400 });
      if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) return NextResponse.json({ error: 'حجم الفيديو يجب ألا يتجاوز 100 ميجابايت.' }, { status: 400 });
      const path = lessonId + '/' + randomUUID() + '.' + ext;
      const { data, error } = await s.storage.from('lesson-media').createSignedUploadUrl(path);
      if (error || !data) return NextResponse.json({ error: error?.message || 'تعذّر تجهيز رفع الفيديو.' }, { status: 500 });
      return NextResponse.json({ path: data.path, token: data.token });
    }

    if (action === 'finish') {
      const path = String(body.path || '');
      const prefix = lessonId + '/';
      const fileName = path.startsWith(prefix) ? path.slice(prefix.length) : '';
      const parts = fileName.split('.');
      if (parts.length !== 2 || !/^[0-9a-f-]{36}$/i.test(parts[0]) || !['mp4','webm','mov'].includes(parts[1].toLowerCase())) {
        return NextResponse.json({ error: 'مسار الفيديو غير صالح.' }, { status: 400 });
      }
      const { data: uploadedFiles, error: storageReadError } = await s.storage.from('lesson-media').list(lessonId, { search: fileName });
      if (storageReadError || !uploadedFiles?.some((file: any) => file.name === fileName)) return NextResponse.json({ error: 'لم نعثر على ملف الفيديو المرفوع. أعد الرفع ثم حاول الربط.' }, { status: 400 });
      // نحتفظ بمسار الفيديو السابق ونرجّعه للواجهة قبل الاستبدال (الملف القديم لا يُحذف من المخزن)
      const { data: before } = await s.from('lessons').select('video_path,video_url').eq('id', lessonId).maybeSingle();
      const { error } = await s.from('lessons').update({ video_path: path, video_url: null }).eq('id', lessonId);
      if (error) return NextResponse.json({ error: 'تم رفع الملف لكن تعذّر ربطه بالدرس: ' + error.message }, { status: 500 });
      return NextResponse.json({ ok: true, previousPath: before?.video_path ?? null, previousUrl: before?.video_url ?? null });
    }

    if (action === 'delete-storage') {
      if (profile.role !== 'admin') return NextResponse.json({ error: 'حذف ملفات التخزين متاح لمدير المنصة فقط.' }, { status: 403 });
      const { data: current, error: currentError } = await s.from('lessons').select('id,video_path,video_url').eq('id', lessonId).maybeSingle();
      if (currentError || !current) return NextResponse.json({ error: 'لم يتم العثور على الدرس.' }, { status: 404 });
      const yt = String(current.video_url || '').trim().match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
      if (!yt) return NextResponse.json({ error: 'الدرس لسه مالوش رابط يوتيوب شغال. اربط الفيديو على يوتيوب الأول، وبعد ما تتأكد إنه بيلعب في الدرس ارجع احذف الملف من التخزين.' }, { status: 400 });
      try {
        const check = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + yt[1]));
        if (!check.ok) return NextResponse.json({ error: 'رابط يوتيوب مش شغال أو الفيديو مش متاح للعامة. ما اتحذفش أي حاجة.' }, { status: 400 });
      } catch {
        return NextResponse.json({ error: 'تعذّر التأكد من رابط يوتيوب دلوقتي. ما اتحذفش أي حاجة، جرّب تاني.' }, { status: 400 });
      }
      const storagePath = String(current.video_path || '');
      if (!storagePath) return NextResponse.json({ ok: true, removed: null });
      const { error: removeError } = await s.storage.from('lesson-media').remove([storagePath]);
      if (removeError) return NextResponse.json({ error: 'تعذّر حذف الملف من التخزين: ' + removeError.message }, { status: 500 });
      const { error: clearError } = await s.from('lessons').update({ video_path: null }).eq('id', lessonId);
      if (clearError) return NextResponse.json({ error: 'اتحذف الملف من التخزين لكن تعذّر تحديث الدرس: ' + clearError.message }, { status: 500 });
      return NextResponse.json({ ok: true, removed: storagePath });
    }
    if (action === 'unlink') {
      // فكّ ربط الفيديو فقط: الملف القديم يفضل في المخزن ولا يُحذف
      const { data: before } = await s.from('lessons').select('video_path,video_url').eq('id', lessonId).maybeSingle();
      if (!before?.video_path && !before?.video_url) return NextResponse.json({ ok: true, previousPath: null, previousUrl: null });
      const { error } = await s.from('lessons').update({ video_path: null, video_url: null }).eq('id', lessonId);
      if (error) return NextResponse.json({ error: 'تعذّر فكّ ربط الفيديو: ' + error.message }, { status: 500 });
      return NextResponse.json({ ok: true, previousPath: before?.video_path ?? null, previousUrl: before?.video_url ?? null });
    }

    return NextResponse.json({ error: 'طلب غير معروف.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}
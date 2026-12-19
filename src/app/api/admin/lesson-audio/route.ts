import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 30 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav' };
// نطاقات HeyGen التي تُنزَّل منها التسجيلات (روابط مؤقتة تُحوَّل إلى تخزين دائم).
const HEYGEN_HOSTS = new Set(['heygen-resources-prod.s3.amazonaws.com', 'resource.heygen.ai', 'resource2.heygen.ai', 'files.heygen.ai']);
const BUCKET = 'lesson-audio';

function isAllowedHeyGenHost(hostname: string) {
  return HEYGEN_HOSTS.has(hostname) || hostname.endsWith('.heygen.ai');
}

function storageErrorMessage(message: string) {
  if (/bucket not found/i.test(message)) {
    return 'مخزن الصوت «lesson-audio» غير مُهيّأ في قاعدة البيانات. شغّل ملف الإعداد supabase/migrations/0020_lesson_audio_storage.sql مرة واحدة في Supabase SQL Editor.';
  }
  return message;
}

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

    if (action === 'import-url') {
      let sourceUrl: URL;
      try { sourceUrl = new URL(String(body.sourceUrl || '')); } catch {
        return NextResponse.json({ error: 'رابط الصوت غير صحيح.' }, { status: 400 });
      }
      if (sourceUrl.protocol !== 'https:' || !isAllowedHeyGenHost(sourceUrl.hostname)) {
        return NextResponse.json({ error: 'يمكن استيراد رابط صوت HeyGen المسموح به فقط.' }, { status: 400 });
      }
      const response = await fetch(sourceUrl.toString(), { redirect: 'error', signal: AbortSignal.timeout(60_000) });
      if (!response.ok) return NextResponse.json({ error: 'تعذّر تنزيل التسجيل من رابط المصدر؛ قد يكون الرابط انتهت صلاحيته.' }, { status: 502 });
      const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const extension = mime === 'audio/mpeg' || mime === 'audio/mp3' ? 'mp3' : mime === 'audio/wav' || mime === 'audio/x-wav' ? 'wav' : '';
      if (!extension) return NextResponse.json({ error: 'صيغة الصوت المستلمة غير مدعومة.' }, { status: 415 });
      const declaredSize = Number(response.headers.get('content-length') || 0);
      if (declaredSize > MAX_BYTES) return NextResponse.json({ error: 'حجم التسجيل أكبر من 30 ميجابايت.' }, { status: 413 });
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!bytes.length || bytes.byteLength > MAX_BYTES) return NextResponse.json({ error: 'حجم التسجيل غير صالح أو أكبر من 30 ميجابايت.' }, { status: 413 });

      const path = lessonId + '/' + randomUUID() + '.' + extension;
      const { error: uploadError } = await s.storage.from('lesson-audio').upload(path, bytes, {
        contentType: extension === 'mp3' ? 'audio/mpeg' : 'audio/wav',
        cacheControl: '31536000',
        upsert: false,
      });
      if (uploadError) return NextResponse.json({ error: 'تعذّر حفظ التسجيل في مكتبة الأكاديمية: ' + storageErrorMessage(uploadError.message) }, { status: 500 });

      const { data: publicData } = s.storage.from('lesson-audio').getPublicUrl(path);
      const { error: updateError } = await s.from('lessons').update({ audio_url: publicData.publicUrl }).eq('id', lessonId);
      if (updateError) {
        await s.storage.from('lesson-audio').remove([path]);
        return NextResponse.json({ error: 'تم رفع التسجيل لكن تعذّر ربطه بالدرس: ' + updateError.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, audio_url: publicData.publicUrl });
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
      if (error || !data) return NextResponse.json({ error: error ? storageErrorMessage(error.message) : 'تعذّر تجهيز رفع الصوت.' }, { status: 500 });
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
      if (storageReadError) return NextResponse.json({ error: storageErrorMessage(storageReadError.message) }, { status: 500 });
      if (!uploadedFiles?.some((file: any) => file.name === fileName)) return NextResponse.json({ error: 'لم نعثر على الملف المرفوع. أعد الرفع ثم حاول الربط.' }, { status: 400 });
      const { data: publicData } = s.storage.from('lesson-audio').getPublicUrl(path);
      const { error } = await s.from('lessons').update({ audio_url: publicData.publicUrl }).eq('id', lessonId);
      if (error) return NextResponse.json({ error: 'تم رفع الملف لكن تعذّر ربطه بالدرس: ' + error.message }, { status: 500 });
      return NextResponse.json({ ok: true, audio_url: publicData.publicUrl });
    }

    if (action === 'delete') {
      const { data: current, error: readError } = await s.from('lessons').select('audio_url').eq('id', lessonId).maybeSingle();
      if (readError) return NextResponse.json({ error: 'تعذّر قراءة حالة الصوت: ' + readError.message }, { status: 500 });
      const currentUrl = String(current?.audio_url || '');
      if (!currentUrl) return NextResponse.json({ ok: true, removed: false });

      const { error: unlinkError } = await s.from('lessons').update({ audio_url: null }).eq('id', lessonId);
      if (unlinkError) return NextResponse.json({ error: 'تعذّر فصل الصوت عن الدرس: ' + unlinkError.message }, { status: 500 });

      const marker = '/' + BUCKET + '/';
      const position = currentUrl.indexOf(marker);
      const objectPath = position >= 0 ? decodeURIComponent(currentUrl.slice(position + marker.length).split('?')[0]) : '';
      if (objectPath.startsWith(lessonId + '/')) {
        const { error: removeError } = await s.storage.from(BUCKET).remove([objectPath]);
        if (removeError) return NextResponse.json({ ok: true, removed: false, warning: 'تم فصل الصوت عن الدرس، لكن تعذّر حذف الملف من التخزين: ' + storageErrorMessage(removeError.message) });
      }
      return NextResponse.json({ ok: true, removed: true });
    }

    return NextResponse.json({ error: 'طلب غير معروف.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' }, { status: 500 });
  }
}

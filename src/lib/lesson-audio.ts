import { db } from '@/lib/supabase';

/** بادئة الرابط العام القديم لملفات الصوت في مخزن الأكاديمية. */
const PUBLIC_PREFIX = '/object/public/lesson-audio/';

/**
 * رابط تشغيل الصوت للطالب.
 * مخزن lesson-audio خاص: الصوت متاح للطلاب المسجلين فقط، فنستبدل الرابط العام
 * القديم برابط موقّع مؤقت. الروابط الخارجية القديمة (HeyGen) تُترك كما هي.
 */
export async function resolveAudioUrl(audioUrl: string | null | undefined): Promise<string | null> {
  const value = String(audioUrl ?? '').trim();
  if (!value) return null;
  const index = value.indexOf(PUBLIC_PREFIX);
  if (index === -1) return value;
  const path = decodeURIComponent(value.slice(index + PUBLIC_PREFIX.length).split('?')[0]);
  if (!path) return value;
  const { data } = await db().storage.from('lesson-audio').createSignedUrl(path, 3600);
  return data?.signedUrl ?? value;
}

'use server';

import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';

/**
 * تسجيل إن الطالب خلّص الدرس — بيدخل في نفس تقدّم الدروس في المنصة،
 * فبيظهر في «لوحتي» وفي تقارير المعلم. مفيش جدول جديد: بنستخدم lesson_progress.
 */
export async function completeShatterLesson(platformLessonId: string) {
  const id = String(platformLessonId ?? '').trim();
  if (!id) return { ok: false as const };
  const { user } = await requireUser();
  const { error } = await db()
    .from('lesson_progress')
    .upsert({ user_id: user.id, lesson_id: id, completed: true, completed_at: new Date().toISOString() }, { onConflict: 'user_id,lesson_id' });
  if (error) return { ok: false as const };
  return { ok: true as const };
}

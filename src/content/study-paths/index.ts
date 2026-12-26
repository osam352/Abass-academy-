import type { StudyPathContent } from './types';
import adabAlWalidayn from './3950509e-7037-4b17-9014-f4156611cd4c.json';

/**
 * سجل مسارات المذاكرة.
 *
 * لإضافة درس جديد: أضف ملف JSON بنفس بنية types.ts، ثم أضف سطرًا هنا بمفتاح
 * هو معرّف الدرس (lessons.id) على المنصة. لا حاجة لأي تعديل آخر في الصفحة.
 * التفاصيل في README.md المجاور.
 */
const registry: Record<string, StudyPathContent> = {
  '3950509e-7037-4b17-9014-f4156611cd4c': adabAlWalidayn as StudyPathContent,
};

export function getStudyPath(lessonId: string | null | undefined): StudyPathContent | null {
  if (!lessonId) return null;
  return registry[lessonId] ?? null;
}

export function listStudyPathLessonIds(): string[] {
  return Object.keys(registry);
}

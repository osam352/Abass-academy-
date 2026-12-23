import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';
import ExamBuilder from './exam-builder';

export const dynamic = 'force-dynamic';

type LessonRow = {
  id: string;
  title: string;
  position: number | null;
  courses: { title: string | null; grade: string | null } | { title: string | null; grade: string | null }[] | null;
  units: { title: string | null } | { title: string | null }[] | null;
};

export default async function ExamsPage() {
  await requireStaff();
  const s = db();
  const { data } = await s
    .from('lessons')
    .select('id,title,position,courses(title,grade),units(title)')
    .order('position', { ascending: true })
    .limit(600);

  const rows = (data ?? []) as LessonRow[];
  const lessons = rows
    .map((row) => {
      const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
      const unit = Array.isArray(row.units) ? row.units[0] : row.units;
      return {
        id: row.id,
        title: String(row.title ?? '').slice(0, 160),
        course: String(course?.title ?? 'بدون كورس'),
        grade: course?.grade ?? null,
        unit: unit?.title ?? null,
      };
    })
    .filter((l) => l.title)
    .sort((a, b) => a.course.localeCompare(b.course, 'ar'));

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
        <h2 className="text-xl font-extrabold text-navy sm:text-2xl">أداة الامتحانات</h2>
        <p className="mt-1 text-sm text-slate-600">
          اختار درسًا من دروس المنصة، ولّد منه امتحانًا قصيرًا بأسئلة مختلطة، راجع الأسئلة ومفتاح الإجابات، وبعدها أنشئ الاختبار كمسودة على نظام الاختبارات.
        </p>
        <p className="mt-1 text-xs text-slate-500">صفحة المعلم فقط — لا تظهر للطلاب ولا في أي قائمة لديهم.</p>
      </section>
      <ExamBuilder lessons={lessons} />
    </div>
  );
}

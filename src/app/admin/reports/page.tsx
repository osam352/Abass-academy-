import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { fmt } from '@/components';

export const dynamic = 'force-dynamic';

export default async function Reports() {
  await requireAdmin();
  const { data: students } = await db()
    .from('profiles')
    .select('id,full_name,grade,is_active,created_at')
    .eq('role', 'student')
    .order('created_at', { ascending: false });

  const rows = await Promise.all((students ?? []).map(async (student: any) => {
    const { data, error } = await db().rpc('student_analytics', { uid: student.id });
    const report = error ? null : data as any;
    const courses = report?.courses ?? [];
    const attempts = report?.attempts ?? [];
    const completed = courses.reduce((sum: number, c: any) => sum + Number(c.lessons_done ?? 0), 0);
    const total = courses.reduce((sum: number, c: any) => sum + Number(c.lessons_total ?? 0), 0);
    return { student, report, coursesCount: courses.length, attemptsCount: attempts.length, completed, total };
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">تقارير أداء الطلاب</h1>
        <p className="text-sm text-gray-500">متابعة التقدم الدراسي ونتائج الاختبارات لكل طالب.</p>
      </div>
      <div className="card">
        <div className="text-sm text-gray-500">إجمالي الطلاب</div>
        <div className="text-3xl font-extrabold">{rows.length}</div>
      </div>
      {rows.length === 0 ? (
        <div className="card text-center">
          <h2 className="font-bold">لا توجد حسابات طلاب حتى الآن</h2>
          <p className="mt-2 text-sm text-gray-500">ستظهر تقارير التقدم والاختبارات هنا تلقائيًا بعد تسجيل الطلاب وبدء استخدامهم للأكاديمية.</p>
        </div>
      ) : rows.map(({ student, report, coursesCount, attemptsCount, completed, total }) => (
        <section key={student.id} className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-extrabold">{student.full_name || 'طالب بدون اسم'}</h2>
            <span className="text-sm text-gray-500">{student.grade || 'الصف غير محدد'}</span>
            <span className="flex-1" />
            <span className={student.is_active ? 'text-sm text-green-700' : 'text-sm text-red-700'}>
              {student.is_active ? 'حساب نشط' : 'حساب غير نشط'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div><div className="text-xs text-gray-500">الكورسات</div><b>{coursesCount}</b></div>
            <div><div className="text-xs text-gray-500">الدروس المكتملة</div><b>{completed} / {total}</b></div>
            <div><div className="text-xs text-gray-500">الاختبارات المسلّمة</div><b>{attemptsCount}</b></div>
            <div><div className="text-xs text-gray-500">متوسط الدرجات</div><b>{report?.average_pct == null ? '—' : report.average_pct + '%'}</b></div>
          </div>
          {report?.weak_topics?.length ? (
            <p className="text-sm"><b>موضوعات تحتاج مراجعة:</b> {report.weak_topics.join('، ')}</p>
          ) : (
            <p className="text-sm text-gray-500">لا توجد موضوعات تحتاج مراجعة مسجلة حتى الآن.</p>
          )}
          <p className="text-xs text-gray-400">تاريخ التسجيل: {fmt(student.created_at)}</p>
          <a href={`/admin/reports/${student.id}`} className="inline-flex font-bold text-sky-700 underline">عرض التقرير التفصيلي وطباعته PDF</a>
          {report == null && <p className="text-sm text-red-600">تعذر تحميل تحليل هذا الطالب مؤقتًا.</p>}
        </section>
      ))}
    </div>
  );
}

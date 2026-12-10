import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { fmt } from '@/components';
import { GRADES } from '@/lib/ar';

export const dynamic = 'force-dynamic';

type Student = {
  id: string;
  full_name: string | null;
  grade: string | null;
  is_active: boolean;
  created_at: string;
};
type CourseProgress = { lessons_done?: number; lessons_total?: number };
type Analytics = {
  courses?: CourseProgress[];
  attempts?: unknown[];
  average_pct?: number | null;
  weak_topics?: string[];
};
type Status = 'متفوق' | 'يحتاج متابعة' | 'لم يبدأ' | 'تعذر التحليل' | 'منتظم';
type Row = {
  student: Student;
  report: Analytics | null;
  coursesCount: number;
  attemptsCount: number;
  completed: number;
  total: number;
  progressPct: number | null;
  averagePct: number | null;
  status: Status;
};

export default async function Reports({ searchParams }: { searchParams: { grade?: string } }) {
  await requireAdmin();
  const selectedGrade = GRADES.find((grade) => grade === searchParams.grade) ?? '';
  const { data: students, error: studentsError } = await db()
    .from('profiles')
    .select('id,full_name,grade,is_active,created_at')
    .eq('role', 'student')
    .order('created_at', { ascending: false });

  const rows: Row[] = await Promise.all(((students ?? []) as Student[]).map(async (student) => {
    const { data, error } = await db().rpc('student_analytics', { uid: student.id });
    const report = error ? null : data as Analytics;
    const courses = report?.courses ?? [];
    const attempts = report?.attempts ?? [];
    const completed = courses.reduce((sum, course) => sum + Number(course.lessons_done ?? 0), 0);
    const total = courses.reduce((sum, course) => sum + Number(course.lessons_total ?? 0), 0);
    const averagePct = report?.average_pct == null ? null : Number(report.average_pct);
    const progressPct = total > 0 ? Math.round(completed / total * 100) : null;
    let status: Status = 'منتظم';
    if (!report) status = 'تعذر التحليل';
    else if (attempts.length === 0 && completed === 0) status = 'لم يبدأ';
    else if ((averagePct !== null && averagePct < 60) || (progressPct !== null && progressPct < 25)) status = 'يحتاج متابعة';
    else if (averagePct !== null && averagePct >= 85 && (progressPct === null || progressPct >= 70)) status = 'متفوق';
    return { student, report, coursesCount: courses.length, attemptsCount: attempts.length, completed, total, progressPct, averagePct, status };
  }));

  const gradeStats = GRADES.map((grade) => {
    const gradeRows = rows.filter((row) => row.student.grade === grade);
    const scored = gradeRows.filter((row) => row.averagePct !== null);
    const average = scored.length
      ? Math.round(scored.reduce((sum, row) => sum + (row.averagePct ?? 0), 0) / scored.length)
      : null;
    return {
      grade,
      total: gradeRows.length,
      top: gradeRows.filter((row) => row.status === 'متفوق').length,
      followUp: gradeRows.filter((row) => row.status === 'يحتاج متابعة').length,
      notStarted: gradeRows.filter((row) => row.status === 'لم يبدأ').length,
      average,
    };
  });
  const visibleRows = selectedGrade ? rows.filter((row) => row.student.grade === selectedGrade) : rows;
  const count = (status: Status) => visibleRows.filter((row) => row.status === status).length;
  const scoredRows = visibleRows.filter((row) => row.averagePct !== null);
  const overallAverage = scoredRows.length
    ? Math.round(scoredRows.reduce((sum, row) => sum + (row.averagePct ?? 0), 0) / scoredRows.length)
    : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">تقارير أداء الطلاب حسب الصف</h1>
        <p className="text-sm text-gray-500">اختر الصف لمراجعة المتفوقين والطلاب الذين يحتاجون إلى متابعة.</p>
      </div>
      {studentsError && <div className="card text-sm text-red-700">تعذر تحميل قائمة الطلاب. حدّث الصفحة أو راجع اتصال قاعدة البيانات.</div>}

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">ملخص الصفوف الدراسية</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {gradeStats.map((item) => (
            <Link key={item.grade} href={`/admin/reports?grade=${encodeURIComponent(item.grade)}`} className={`card block space-y-2 transition hover:border-sky-400 ${selectedGrade === item.grade ? 'border-2 border-sky-600' : ''}`}>
              <h3 className="font-extrabold">{item.grade}</h3>
              <div className="text-2xl font-extrabold">{item.total} <span className="text-sm font-normal text-gray-500">طالب</span></div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <span className="text-emerald-700">متفوق: {item.top}</span>
                <span className="text-amber-700">متابعة: {item.followUp}</span>
                <span className="text-gray-600">لم يبدأ: {item.notStarted}</span>
              </div>
              <p className="text-xs text-gray-500">متوسط الدرجات: {item.average === null ? 'لا توجد نتائج' : item.average + '%'}</p>
              <span className="text-sm font-bold text-sky-700 underline">عرض طلاب الصف</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="card flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h2 className="font-bold">{selectedGrade || 'كل الصفوف الدراسية'}</h2>
          <p className="text-xs text-gray-500">عدد الطلاب في العرض الحالي: {visibleRows.length}</p>
        </div>
        {selectedGrade && <Link href="/admin/reports" className="text-sm font-bold text-sky-700 underline">عرض كل الصفوف</Link>}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="card"><div className="text-xs text-gray-500">إجمالي الطلاب</div><div className="text-3xl font-extrabold">{visibleRows.length}</div></div>
        <div className="card"><div className="text-xs text-gray-500">متفوقون</div><div className="text-3xl font-extrabold text-emerald-700">{count('متفوق')}</div></div>
        <div className="card"><div className="text-xs text-gray-500">يحتاجون متابعة</div><div className="text-3xl font-extrabold text-amber-700">{count('يحتاج متابعة')}</div></div>
        <div className="card"><div className="text-xs text-gray-500">لم يبدأوا التعلم</div><div className="text-3xl font-extrabold">{count('لم يبدأ')}</div></div>
        <div className="card"><div className="text-xs text-gray-500">متوسط الدرجات</div><div className="text-3xl font-extrabold">{overallAverage === null ? '—' : overallAverage + '%'}</div></div>
      </section>

      <div className="card text-xs leading-6 text-gray-500">
        تصنيف إرشادي: المتفوق من متوسط 85% فأعلى مع تقدم 70% فأكثر، ويحتاج متابعة عند متوسط أقل من 60% أو تقدم أقل من 25%. الطالب الذي لم يؤدِّ اختبارات ولم يكمل دروسًا يظهر في «لم يبدأ». غياب البيانات لا يعني ضعف الطالب.
      </div>

      {visibleRows.length === 0 ? (
        <div className="card text-center">
          <h2 className="font-bold">{selectedGrade ? 'لا يوجد طلاب مسجلون في هذا الصف حتى الآن' : 'لا توجد حسابات طلاب حتى الآن'}</h2>
          <p className="mt-2 text-sm text-gray-500">ستظهر التقارير هنا بعد إضافة الطلاب وبدء استخدامهم للأكاديمية.</p>
        </div>
      ) : visibleRows.map(({ student, report, coursesCount, attemptsCount, completed, total, progressPct, averagePct, status }) => (
        <section key={student.id} className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-extrabold">{student.full_name || 'طالب بدون اسم'}</h2>
            <span className="text-sm text-gray-500">{student.grade || 'الصف غير محدد'}</span>
            <span className="flex-1" />
            <span className={status === 'متفوق' ? 'rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800' : status === 'يحتاج متابعة' ? 'rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800' : 'rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-700'}>{status}</span>
            <span className={student.is_active ? 'text-xs text-green-700' : 'text-xs text-red-700'}>{student.is_active ? 'حساب نشط' : 'حساب غير نشط'}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div><div className="text-xs text-gray-500">الكورسات</div><b>{coursesCount}</b></div>
            <div><div className="text-xs text-gray-500">الدروس المكتملة</div><b>{completed} / {total}</b></div>
            <div><div className="text-xs text-gray-500">نسبة التقدم</div><b>{progressPct === null ? '—' : progressPct + '%'}</b></div>
            <div><div className="text-xs text-gray-500">الاختبارات / متوسط الدرجات</div><b>{attemptsCount} / {averagePct === null ? '—' : averagePct + '%'}</b></div>
          </div>
          {progressPct !== null && <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-sky-700" style={{ width: progressPct + '%' }} /></div>}
          {report?.weak_topics?.length ? <p className="text-sm"><b>موضوعات تحتاج مراجعة:</b> {report.weak_topics.join('، ')}</p> : <p className="text-sm text-gray-500">لا توجد موضوعات تحتاج مراجعة مسجلة حاليًا.</p>}
          <p className="text-xs text-gray-400">تاريخ التسجيل: {fmt(student.created_at)}</p>
          <Link href={`/admin/students/${student.id}`} className="inline-flex font-bold text-sky-700 underline">متابعة الطالب</Link>
          <span className="mx-2 text-gray-300">|</span>
          <Link href={`/admin/reports/${student.id}`} className="inline-flex font-bold text-sky-700 underline">التقرير التفصيلي وطباعته PDF</Link>
          {report == null && <p className="text-sm text-red-600">تعذر تحميل تحليل هذا الطالب مؤقتًا.</p>}
        </section>
      ))}
    </div>
  );
}

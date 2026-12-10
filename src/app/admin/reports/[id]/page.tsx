import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { fmt } from '@/components';
import ReportPrintButton from './report-print-button';

export const dynamic = 'force-dynamic';

export default async function StudentReport({ params }: { params: { id: string } }) {
  await requireAdmin();
  const s = db();
  const { data: student } = await s.from('profiles')
    .select('id,full_name,grade,is_active,created_at')
    .eq('id', params.id).eq('role', 'student').maybeSingle();
  if (!student) notFound();

  const { data, error } = await s.rpc('student_analytics', { uid: student.id });
  const analytics: any = error ? null : data;
  const courses = analytics?.courses ?? [];
  const attempts = analytics?.attempts ?? [];
  const completed = courses.reduce((sum: number, course: any) => sum + Number(course.lessons_done ?? 0), 0);
  const total = courses.reduce((sum: number, course: any) => sum + Number(course.lessons_total ?? 0), 0);
  const progress = total > 0 ? Math.round(completed / total * 100) : 0;

  return (
    <main dir="rtl" className="mx-auto max-w-4xl space-y-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/reports" className="text-sm font-bold underline">العودة إلى التقارير</Link>
        <ReportPrintButton />
      </div>
      <header className="rounded-2xl border p-5 text-center">
        <p className="text-xs font-bold tracking-widest">ABASS ACADEMY</p>
        <h1 className="mt-2 text-2xl font-extrabold">تقرير الأداء الدراسي</h1>
        <p className="mt-3 text-lg font-bold">{student.full_name || 'طالب'}</p>
        <p>{student.grade || 'الصف غير محدد'}</p>
        <p className="mt-1 text-xs text-slate-500">تاريخ التسجيل: {fmt(student.created_at)}</p>
      </header>
      {error ? <div className="card text-red-700">تعذر تحميل التحليل الدراسي حاليًا.</div> : <>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card"><p className="text-xs text-slate-500">الكورسات</p><b className="text-2xl">{courses.length}</b></div>
          <div className="card"><p className="text-xs text-slate-500">الدروس المكتملة</p><b className="text-2xl">{completed}/{total}</b></div>
          <div className="card"><p className="text-xs text-slate-500">نسبة إكمال الدروس</p><b className="text-2xl">{progress}%</b></div>
          <div className="card"><p className="text-xs text-slate-500">متوسط الاختبارات</p><b className="text-2xl">{analytics?.average_pct == null ? '—' : analytics.average_pct + '%'}</b></div>
        </section>
        <section className="card space-y-3">
          <h2 className="font-extrabold">التقدم في الكورسات</h2>
          {courses.length ? courses.map((course: any) => <div key={course.course_id} className="border-b pb-2 last:border-0">
            <div className="flex justify-between gap-2"><b>{course.title}</b><span>{course.lessons_done}/{course.lessons_total}</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700" style={{ width: `${course.lessons_total ? Math.min(100, Math.round(course.lessons_done / course.lessons_total * 100)) : 0}%` }} /></div>
          </div>) : <p className="text-sm text-slate-500">لا توجد كورسات مسجلة حتى الآن.</p>}
        </section>
        <section className="card space-y-2">
          <h2 className="font-extrabold">نتائج الاختبارات</h2>
          {attempts.length ? <ul className="space-y-2">{attempts.map((attempt: any, i: number) => <li key={i} className="flex justify-between gap-3 border-b pb-2 last:border-0"><span>{attempt.title}<small className="block text-xs text-slate-500">{attempt.at ? fmt(attempt.at) : ''}</small></span><b>{attempt.pct}%</b></li>)}</ul> : <p className="text-sm text-slate-500">لا توجد اختبارات مسلّمة حتى الآن.</p>}
        </section>
        <section className="card">
          <h2 className="font-extrabold">موضوعات تحتاج إلى مراجعة</h2>
          <p className="mt-2 text-sm">{analytics?.weak_topics?.length ? analytics.weak_topics.join('، ') : 'لا توجد موضوعات تحتاج إلى مراجعة مسجلة.'}</p>
        </section>
      </>}
      <footer className="border-t pt-3 text-center text-xs text-slate-500">هذا التقرير صادر من منصة عباس أكاديمي — الأستاذ أسامة عباس، معلم خبير لغة عربية.</footer>
    </main>
  );
}

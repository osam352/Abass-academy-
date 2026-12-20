import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { Err } from '@/components';

async function removeStudent(fd: FormData) {
  'use server';
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const confirmName = String(fd.get('confirm_name') ?? '');
  const reason = String(fd.get('reason') ?? '');
  if (!id) redirect('/admin/students?error=' + encodeURIComponent('طلب غير صحيح.'));
  const { error } = await db().rpc('admin_delete_student', { target: id, confirm_name: confirmName, reason });
  if (error) redirect('/admin/students/' + id + '?error=' + encodeURIComponent(error.message));
  revalidatePath('/admin/students');
  redirect('/admin/students?ok=' + encodeURIComponent('تم حذف حساب الطالب نهائيًا، واتسجلت العملية في سجل التدقيق.'));
}

export const dynamic = 'force-dynamic';

type CourseProgress = { course_id: string; title: string; lessons_total: number; lessons_done: number };
type Attempt = { quiz_id: string; title: string; pct: number | null; at: string | null };
type Analytics = { courses?: CourseProgress[]; attempts?: Attempt[]; average_pct?: number | null; weak_topics?: string[] };

const date = (value?: string | null) =>
  value ? new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';

export default async function StudentDetails({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireAdmin();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.id)) notFound();

  const s = db();
  const [{ data: student, error: studentError }, { data: analyticsData, error: analyticsError }] = await Promise.all([
    s.from('profiles').select('id, full_name, grade, role, is_active, created_at').eq('id', params.id).maybeSingle(),
    s.rpc('student_analytics', { uid: params.id }),
  ]);
  if (studentError || !student) notFound();
  const analytics = (analyticsData ?? {}) as Analytics;
  const courses = analytics.courses ?? [];
  const attempts = analytics.attempts ?? [];
  const weakTopics = analytics.weak_topics ?? [];

  return (
    <div className="space-y-5">
      <Link href="/admin/students" className="text-sm font-bold text-blue-700 underline">العودة إلى المستخدمين</Link>
      <Err sp={searchParams} />
      <section className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold">متابعة الطالب: {student.full_name || 'بدون اسم'}</h1>
          <span className={student.is_active ? 'rounded-full bg-green-100 px-3 py-1 text-sm text-green-800' : 'rounded-full bg-red-100 px-3 py-1 text-sm text-red-800'}>{student.is_active ? 'حساب نشط' : 'حساب غير نشط'}</span>
        </div>
        <p className="text-sm text-slate-600">الصف: {student.grade || 'غير محدد'} · الدور: {student.role} · تاريخ التسجيل: {date(student.created_at)}</p>
      </section>

      {analyticsError ? <div className="card text-amber-800">تعذر تحميل التحليلات حاليًا. راجع صلاحيات دالة تحليلات الطلاب في قاعدة البيانات.</div> : <>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card"><div className="text-sm text-slate-600">الكورسات المسجل بها</div><div className="text-3xl font-extrabold">{courses.length}</div></div>
          <div className="card"><div className="text-sm text-slate-600">محاولات الاختبارات</div><div className="text-3xl font-extrabold">{attempts.length}</div></div>
          <div className="card"><div className="text-sm text-slate-600">متوسط النتائج</div><div className="text-3xl font-extrabold">{analytics.average_pct == null ? '—' : String(analytics.average_pct) + '%'}</div></div>
        </div>

        <section className="card space-y-3">
          <h2 className="text-xl font-extrabold">تقدم الكورسات</h2>
          {courses.length ? courses.map((course) => {
            const total = Number(course.lessons_total) || 0;
            const done = Number(course.lessons_done) || 0;
            const percent = total ? Math.min(100, Math.round(done / total * 100)) : 0;
            return <div key={course.course_id} className="space-y-2 border-b pb-3 last:border-0">
              <div className="flex flex-wrap justify-between gap-2"><b>{course.title}</b><span className="text-sm">{done} من {total} درس · {percent}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-700" style={{ width: String(percent) + '%' }} /></div>
            </div>;
          }) : <p className="text-sm text-slate-600">لا توجد تسجيلات في كورسات حتى الآن.</p>}
        </section>

        <section className="card space-y-3">
          <h2 className="text-xl font-extrabold">نتائج الاختبارات</h2>
          {attempts.length ? <div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr className="border-b"><th className="p-2">الاختبار</th><th className="p-2">النتيجة</th><th className="p-2">التاريخ</th></tr></thead><tbody>{attempts.map((a, i) => <tr key={a.quiz_id + '-' + i} className="border-b last:border-0"><td className="p-2 font-semibold">{a.title}</td><td className="p-2">{a.pct == null ? '—' : String(a.pct) + '%'}</td><td className="p-2">{date(a.at)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-600">لم يؤدِّ الطالب اختبارات بعد.</p>}
        </section>

        <section className="card space-y-2">
          <h2 className="text-xl font-extrabold">موضوعات تحتاج إلى مراجعة</h2>
          {weakTopics.length ? <div className="flex flex-wrap gap-2">{weakTopics.map((topic) => <span key={topic} className="rounded-full bg-amber-100 px-3 py-1 text-sm text-amber-900">{topic}</span>)}</div> : <p className="text-sm text-slate-600">لا توجد موضوعات ضعيفة مسجلة حاليًا.</p>}
        </section>
      </>}

      <section className="card space-y-3 border-rose-200 bg-rose-50">
        <h2 className="text-xl font-extrabold text-rose-900">حذف حساب الطالب</h2>
        <p className="text-sm leading-7 text-rose-900">الحذف نهائي: بيتمسح الحساب من نظام الدخول، وملفه الشخصي، وتسجيلاته في الكورسات، وتقدمه في الدروس، ومحاولات اختباراته، وإشعاراته، ونتائج الاختبارات المستقلة. العملية بتتسجل في سجل تدقيق باسمك وتاريخها، ومش ممكن التراجع عنها.</p>
        <form action={removeStudent} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={student.id} />
          <label className="grid gap-1 text-sm font-semibold">اكتب اسم الطالب بالظبط للتأكيد (أو بريد الحساب لو الحساب مالوش اسم)<input name="confirm_name" required className="input" placeholder={student.full_name || 'اسم الطالب'} /></label>
          <label className="grid gap-1 text-sm font-semibold">سبب الحذف (اختياري)<input name="reason" className="input" placeholder="مثال: حساب اختبار" /></label>
          <button className="btn sm:col-span-2 bg-rose-700 text-white hover:bg-rose-800">حذف الحساب نهائيًا</button>
        </form>
      </section>
    </div>
  );
}

import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { GRADES, QTYPES } from '@/lib/ar';

export const dynamic = 'force-dynamic';

type Search = { q?: string; grade?: string; type?: string };

export default async function QuestionBank({ searchParams }: { searchParams: Search }) {
  await requireStaff();
  const s = db();
  const term = (searchParams.q ?? '').trim().slice(0, 120);
  const grade = GRADES.includes(searchParams.grade as (typeof GRADES)[number]) ? searchParams.grade! : '';
  const type = Object.prototype.hasOwnProperty.call(QTYPES, searchParams.type) ? searchParams.type! : '';

  const { data: questions, error } = await s
    .from('questions')
    .select('id,prompt,type,topic,points,quiz_id,position')
    .order('position')
    .limit(300);

  if (error) {
    return <div dir="rtl" className="card">تعذر تحميل بنك الأسئلة: {error.message}</div>;
  }

  const rows = questions ?? [];
  const quizIds = [...new Set(rows.map((x: any) => x.quiz_id))];
  const { data: quizzes } = quizIds.length
    ? await s.from('quizzes').select('id,title,course_id,status').in('id', quizIds)
    : { data: [] as any[] };
  const courseIds = [...new Set((quizzes ?? []).map((x: any) => x.course_id))];
  const { data: courses } = courseIds.length
    ? await s.from('courses').select('id,title,grade').in('id', courseIds)
    : { data: [] as any[] };

  const quizMap = new Map((quizzes ?? []).map((x: any) => [x.id, x]));
  const courseMap = new Map((courses ?? []).map((x: any) => [x.id, x]));
  const normalizedTerm = term.toLocaleLowerCase('ar');
  const filtered = rows.filter((question: any) => {
    const quiz: any = quizMap.get(question.quiz_id);
    const course: any = quiz ? courseMap.get(quiz.course_id) : null;
    const matchesTerm = !normalizedTerm || [question.prompt, question.topic, quiz?.title, course?.title]
      .some((value) => String(value ?? '').toLocaleLowerCase('ar').includes(normalizedTerm));
    return matchesTerm && (!grade || course?.grade === grade) && (!type || question.type === type);
  });

  return <div dir="rtl" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-bold text-amber-700">إدارة المحتوى</p><h1 className="text-2xl font-extrabold">بنك الأسئلة</h1>
        <p className="mt-1 text-sm text-slate-600">عرض الأسئلة الموجودة في اختبارات الكورسات والبحث فيها وتعديلها.</p></div>
      <Link href="/admin/courses" className="btn-ghost">إدارة الكورسات والاختبارات</Link>
    </div>

    <div className="grid gap-3 sm:grid-cols-3">
      <div className="card"><p className="text-sm text-slate-600">الأسئلة المحمّلة</p><p className="text-2xl font-extrabold">{rows.length}</p></div>
      <div className="card"><p className="text-sm text-slate-600">نتائج البحث</p><p className="text-2xl font-extrabold">{filtered.length}</p></div>
      <div className="card"><p className="text-sm text-slate-600">حد العرض الحالي</p><p className="text-2xl font-extrabold">300</p></div>
    </div>

    <form method="get" className="card grid gap-3 sm:grid-cols-3">
      <label className="sm:col-span-3"><span className="mb-1 block text-sm font-bold">بحث في نص السؤال أو الموضوع أو الاختبار أو الكورس</span>
        <input name="q" defaultValue={term} placeholder="اكتب كلمة للبحث..." className="input" /></label>
      <label><span className="mb-1 block text-sm font-bold">الصف الدراسي</span><select name="grade" defaultValue={grade} className="input"><option value="">كل الصفوف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
      <label><span className="mb-1 block text-sm font-bold">نوع السؤال</span><select name="type" defaultValue={type} className="input"><option value="">كل الأنواع</option>{Object.entries(QTYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <div className="flex items-end gap-2"><button className="btn">تطبيق البحث</button><Link href="/admin/questions" className="btn-ghost">مسح</Link></div>
    </form>

    {rows.length === 300 && <p className="text-sm text-amber-800">يُعرض أول 300 سؤال فقط في هذه الصفحة؛ استخدم الفلاتر لتضييق النتائج.</p>}
    {filtered.length ? <div className="space-y-3">{filtered.map((question: any, index: number) => {
      const quiz: any = quizMap.get(question.quiz_id);
      const course: any = quiz ? courseMap.get(quiz.course_id) : null;
      return <article key={question.id} className="card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-700">{QTYPES[question.type] ?? question.type} · {question.topic || 'عام'} · {question.points} درجة</span>
          <span className="text-xs text-slate-500">#{index + 1}</span>
        </div>
        <p className="font-bold leading-8">{question.prompt}</p>
        <p className="text-sm text-slate-600">{course?.grade ?? 'صف غير محدد'} · {course?.title ?? 'كورس غير متاح'} · {quiz?.title ?? 'اختبار غير متاح'}</p>
        <div className="flex flex-wrap gap-3 text-sm font-bold">
          <Link href={'/admin/questions/' + question.id} className="text-sky-700 underline">تعديل السؤال</Link>
          {quiz && <Link href={'/admin/quizzes/' + quiz.id} className="text-sky-700 underline">فتح الاختبار</Link>}
        </div>
      </article>;
    })}</div> : <div className="card text-center text-slate-600">لا توجد أسئلة تطابق البحث الحالي.</div>}
  </div>;
}

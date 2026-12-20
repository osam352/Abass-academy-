import Link from 'next/link';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { GRADES, QTYPES } from '@/lib/ar';

export const dynamic = 'force-dynamic';

type Search = { q?: string; grade?: string; type?: string; copied?: string; error?: string; page?: string };

async function copyQuestion(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const questionId = String(fd.get('question') ?? '').trim();
  const targetQuizId = String(fd.get('target_quiz') ?? '').trim();
  if (!questionId || !targetQuizId) redirect('/admin/questions?error=' + encodeURIComponent('اختر الاختبار الذي تريد نسخ السؤال إليه.'));
  const [{ data: source }, { data: target }] = await Promise.all([
    s.from('questions').select('id,prompt,type,topic,points,position').eq('id', questionId).maybeSingle(),
    s.from('quizzes').select('id,title').eq('id', targetQuizId).maybeSingle()
  ]);
  if (!source || !target) redirect('/admin/questions?error=' + encodeURIComponent('السؤال أو الاختبار المحدد غير متاح.'));
  const { data: existing } = await s.from('questions').select('id').eq('quiz_id', targetQuizId).eq('prompt', source.prompt).limit(1).maybeSingle();
  if (existing) redirect('/admin/questions?error=' + encodeURIComponent('يوجد سؤال بالنص نفسه داخل الاختبار المحدد بالفعل.'));
  const { data: last } = await s.from('questions').select('position').eq('quiz_id', targetQuizId).order('position', { ascending: false }).limit(1).maybeSingle();
  const { data: copied, error: insertError } = await s.from('questions').insert({
    quiz_id: targetQuizId, prompt: source.prompt, type: source.type,
    topic: source.topic || 'عام', points: source.points, position: (last?.position ?? 0) + 1
  }).select('id').single();
  if (insertError || !copied) redirect('/admin/questions?error=' + encodeURIComponent(insertError?.message || 'تعذر نسخ السؤال.'));
  const [{ data: sourceOptions }, { data: sourceKey }] = await Promise.all([
    s.from('question_options').select('id,label,position').eq('question_id', questionId).order('position'),
    s.from('question_keys').select('correct_option_id,accepted_answers,keywords,explanation').eq('question_id', questionId).maybeSingle()
  ]);
  const optionMap = new Map<string, string>();
  if (sourceOptions?.length) {
    const { data: newOptions, error: optionsError } = await s.from('question_options').insert(
      sourceOptions.map((option: any) => ({ question_id: copied.id, label: option.label, position: option.position }))
    ).select('id,label,position');
    if (optionsError) {
      await s.from('questions').delete().eq('id', copied.id);
      redirect('/admin/questions?error=' + encodeURIComponent(optionsError.message));
    }
    for (const oldOption of sourceOptions as any[]) {
      const newOption = (newOptions ?? []).find((item: any) => item.label === oldOption.label && item.position === oldOption.position);
      if (newOption) optionMap.set(oldOption.id, newOption.id);
    }
  }
  if (sourceKey) {
    const { error: keyError } = await s.from('question_keys').insert({
      question_id: copied.id,
      correct_option_id: sourceKey.correct_option_id ? optionMap.get(sourceKey.correct_option_id) ?? null : null,
      accepted_answers: sourceKey.accepted_answers ?? [],
      keywords: sourceKey.keywords ?? [],
      explanation: sourceKey.explanation ?? ''
    });
    if (keyError) {
      await s.from('questions').delete().eq('id', copied.id);
      redirect('/admin/questions?error=' + encodeURIComponent(keyError.message));
    }
  }
  redirect('/admin/questions?copied=1');
}

export default async function QuestionBank({ searchParams }: { searchParams: Search }) {
  await requireStaff();
  const s = db();
  const term = (searchParams.q ?? '').trim().slice(0, 120);
  const grade = GRADES.includes(searchParams.grade as (typeof GRADES)[number]) ? searchParams.grade! : '';
  const requestedType = searchParams.type ?? '';
  const type = Object.prototype.hasOwnProperty.call(QTYPES, requestedType) ? requestedType : '';

  const PAGE_SIZE = 25;
  const parsedPage = Number(searchParams.page ?? '1');
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;

  const [{ data: quizzes }, { data: courses }] = await Promise.all([
    s.from('quizzes').select('id,title,course_id,status').order('title'),
    s.from('courses').select('id,title,grade').order('title')
  ]);
  const quizRows = quizzes ?? [];
  const courseRows = courses ?? [];
  const quizMap = new Map(quizRows.map((x: any) => [x.id, x]));
  const courseMap = new Map(courseRows.map((x: any) => [x.id, x]));

  // فلترة الصف بتحصل على السيرفر: بنحوّل الصف إلى قائمة الاختبارات التابعة له.
  let quizIds: string[] | null = null;
  if (grade) {
    const courseIds = new Set(courseRows.filter((course: any) => course.grade === grade).map((course: any) => course.id));
    quizIds = quizRows.filter((quiz: any) => courseIds.has(quiz.course_id)).map((quiz: any) => quiz.id);
  }

  // البحث كمان في اسم الاختبار واسم الكورس: بنجيب الاختبارات اللي اسمها أو اسم كورسها فيه الكلمة،
  // وندخلها في نفس شرط البحث بدل ما نرجّع الفلترة للمتصفح.
  const normalizedTerm = term.toLocaleLowerCase('ar');
  const termQuizIds = normalizedTerm
    ? quizRows
        .filter((quiz: any) => {
          const course: any = courseMap.get(quiz.course_id);
          return [quiz.title, course?.title]
            .some((value) => String(value ?? '').toLocaleLowerCase('ar').includes(normalizedTerm));
        })
        .map((quiz: any) => quiz.id)
        .slice(0, 150) // حد أقصى لطول الرابط: كلمة عامة جدًا مش هتضيف قيمة بعد كده
    : [];

  let query = s
    .from('questions')
    .select('id,prompt,type,topic,points,quiz_id,position', { count: 'exact' })
    .order('position');
  if (type) query = query.eq('type', type);
  const safeTerm = term.replace(/[%,()*"\\]/g, ' ').trim();
  if (safeTerm) {
    const filters = ['prompt.ilike.%' + safeTerm + '%', 'topic.ilike.%' + safeTerm + '%'];
    if (termQuizIds.length) filters.push('quiz_id.in.(' + termQuizIds.join(',') + ')');
    query = query.or(filters.join(','));
  }
  if (quizIds) query = quizIds.length ? query.in('quiz_id', quizIds) : query.eq('quiz_id', '00000000-0000-0000-0000-000000000000');

  const from = (page - 1) * PAGE_SIZE;
  const { data: questions, error, count } = await query.range(from, from + PAGE_SIZE - 1);

  if (error) {
    return <div dir="rtl" className="card">تعذر تحميل بنك الأسئلة: {error.message}</div>;
  }

  const rows = questions ?? [];
  const total = count ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageLink = (target: number) => {
    const params = new URLSearchParams();
    if (term) params.set('q', term);
    if (grade) params.set('grade', grade);
    if (type) params.set('type', type);
    params.set('page', String(target));
    return '/admin/questions?' + params.toString();
  };

  return <div dir="rtl" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-bold text-amber-700">إدارة المحتوى</p><h1 className="text-2xl font-extrabold">بنك الأسئلة</h1>
        <p className="mt-1 text-sm text-slate-600">ابحث عن الأسئلة، عدّلها، أو انسخها إلى اختبار آخر مع الاحتفاظ بالاختيارات والإجابة الصحيحة.</p></div>
      <Link href="/admin/courses" className="btn-ghost">إدارة الكورسات والاختبارات</Link>
    </div>

    {searchParams.copied === '1' && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">تم نسخ السؤال إلى الاختبار المحدد بنجاح.</div>}
    {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{searchParams.error}</div>}

    <div className="grid gap-3 sm:grid-cols-3">
      <div className="card"><p className="text-sm text-slate-600">إجمالي الأسئلة المطابقة</p><p className="text-2xl font-extrabold">{total}</p></div>
      <div className="card"><p className="text-sm text-slate-600">المعروض في هذه الصفحة</p><p className="text-2xl font-extrabold">{rows.length}</p></div>
      <div className="card"><p className="text-sm text-slate-600">الصفحة</p><p className="text-2xl font-extrabold">{page} / {totalPages}</p></div>
    </div>

    <form method="get" className="card grid gap-3 sm:grid-cols-3">
      <label className="sm:col-span-3"><span className="mb-1 block text-sm font-bold">بحث في نص السؤال أو الموضوع أو الاختبار أو الكورس</span>
        <input name="q" defaultValue={term} placeholder="اكتب كلمة للبحث..." className="input" /></label>
      <label><span className="mb-1 block text-sm font-bold">الصف الدراسي</span><select name="grade" defaultValue={grade} className="input"><option value="">كل الصفوف</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
      <label><span className="mb-1 block text-sm font-bold">نوع السؤال</span><select name="type" defaultValue={type} className="input"><option value="">كل الأنواع</option>{Object.entries(QTYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <div className="flex items-end gap-2"><button className="btn">تطبيق البحث</button><Link href="/admin/questions" className="btn-ghost">مسح</Link></div>
    </form>

    {rows.length ? <div className="space-y-3">{rows.map((question: any, index: number) => {
      const quiz: any = quizMap.get(question.quiz_id);
      const course: any = quiz ? courseMap.get(quiz.course_id) : null;
      const targetOptions = quizRows.filter((target: any) => target.id !== question.quiz_id).map((target: any) => {
        const targetCourse: any = courseMap.get(target.course_id);
        return { ...target, courseTitle: targetCourse?.title ?? 'كورس', grade: targetCourse?.grade ?? '' };
      });
      return <article key={question.id} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-700">{QTYPES[question.type] ?? question.type} · {question.topic || 'عام'} · {question.points} درجة</span>
          <span className="text-xs text-slate-500">#{from + index + 1}</span>
        </div>
        <p className="font-bold leading-8">{question.prompt}</p>
        <p className="text-sm text-slate-600">{course?.grade ?? 'صف غير محدد'} · {course?.title ?? 'كورس غير متاح'} · {quiz?.title ?? 'اختبار غير متاح'}</p>
        <div className="flex flex-wrap gap-3 text-sm font-bold">
          <Link href={'/admin/questions/' + question.id} className="text-sky-700 underline">تعديل السؤال</Link>
          {quiz && <Link href={'/admin/quizzes/' + quiz.id} className="text-sky-700 underline">فتح الاختبار</Link>}
        </div>
        {targetOptions.length > 0 && <form action={copyQuestion} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[1fr_auto]">
          <input type="hidden" name="question" value={question.id} />
          <label><span className="mb-1 block text-sm font-bold">نسخ السؤال إلى اختبار آخر</span>
            <select name="target_quiz" required defaultValue="" className="input"><option value="" disabled>اختر الاختبار المستهدف</option>
              {targetOptions.map((target: any) => <option key={target.id} value={target.id}>{target.grade ? target.grade + ' · ' : ''}{target.courseTitle} · {target.title}</option>)}
            </select>
          </label>
          <button className="btn self-end">نسخ السؤال</button>
        </form>}
      </article>;
    })}</div> : <div className="card text-center text-slate-600">لا توجد أسئلة تطابق البحث الحالي.</div>}

    <div className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? <Link href={pageLink(page - 1)} className="btn-ghost">الصفحة السابقة</Link> : <span className="btn-ghost opacity-40">الصفحة السابقة</span>}
      <span className="text-sm font-bold">صفحة {page} من {totalPages}</span>
      {page < totalPages ? <Link href={pageLink(page + 1)} className="btn-ghost">الصفحة التالية</Link> : <span className="btn-ghost opacity-40">الصفحة التالية</span>}
    </div>
  </div>;
}

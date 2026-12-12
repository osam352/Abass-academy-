import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty } from '@/components';

export const dynamic = 'force-dynamic';

export default async function SmartQuizzesPage() {
  const { user, profile } = await requireUser();
  const s = db();
  const grade = typeof profile?.grade === 'string' ? profile.grade : '';

  if (!grade) {
    return <div dir="rtl" className="space-y-4">
      <h1 className="text-2xl font-extrabold">الاختبارات الذكية</h1>
      <div className="card">لم يُحدد الصف الدراسي لحسابك بعد. تواصل مع إدارة الأكاديمية لتحديث بياناتك حتى تظهر اختبارات صفك فقط.</div>
    </div>;
  }

  const [{ data: courses }, { data: enrollments }] = await Promise.all([
    s.from('courses').select('id,title,slug,is_free,grade').eq('grade', grade).eq('status', 'published'),
    s.from('course_enrollments').select('course_id').eq('user_id', user.id),
  ]);

  const enrolled = new Set((enrollments ?? []).map((x: any) => x.course_id));
  const accessibleCourses = (courses ?? []).filter((c: any) => c.is_free === true || enrolled.has(c.id));
  const courseIds = accessibleCourses.map((c: any) => c.id);
  const courseMap = new Map(accessibleCourses.map((c: any) => [c.id, c]));

  if (!courseIds.length) {
    return <div dir="rtl" className="space-y-4">
      <h1 className="text-2xl font-extrabold">الاختبارات الذكية</h1>
      <div className="card">لا توجد كورسات متاحة لصفك حاليًا. راجع إدارة الأكاديمية لتفعيل الكورس المناسب.</div>
    </div>;
  }

  const { data: quizzes, error } = await s.from('quizzes')
    .select('id,title,description,course_id,time_limit_minutes,max_attempts')
    .in('course_id', courseIds)
    .eq('status', 'published')
    .order('created_at', { ascending: false });

  if (error) {
    return <div dir="rtl" className="card">تعذر تحميل الاختبارات حاليًا. حاول مرة أخرى لاحقًا.</div>;
  }

  const quizIds = (quizzes ?? []).map((q: any) => q.id);

  // Adaptive guidance: recommend already-published quizzes that cover the student's
  // weakest topics. This does not generate or expose unreviewed questions.
  const [{ data: analytics }, { data: topicRows }] = await Promise.all([
    s.rpc('student_analytics', { uid: user.id }),
    quizIds.length
      ? s.from('questions').select('quiz_id,topic').in('quiz_id', quizIds)
      : Promise.resolve({ data: [] as any[] }),
  ]);
  const weakTopics: string[] = Array.isArray(analytics?.weak_topics) ? analytics.weak_topics : [];
  const topicCoverage = new Map<string, Set<string>>();
  for (const row of topicRows ?? []) {
    if (!topicCoverage.has(row.quiz_id)) topicCoverage.set(row.quiz_id, new Set());
    topicCoverage.get(row.quiz_id)!.add(String(row.topic ?? 'عام'));
  }
  const adaptiveRecommendations = weakTopics.length
    ? [...(quizzes ?? [])]
        .map((quiz: any) => ({
          quiz,
          matched: weakTopics.filter((topic) => topicCoverage.get(quiz.id)?.has(topic) ?? false),
        }))
        .filter((item) => item.matched.length > 0)
        .sort((a, b) => b.matched.length - a.matched.length)
        .slice(0, 3)
    : [];

  const { data: attempts } = quizIds.length
    ? await s.from('quiz_attempts').select('id,quiz_id,status,pct,started_at,submitted_at').eq('user_id', user.id).in('quiz_id', quizIds).order('started_at', { ascending: false })
    : { data: [] as any[] };

  const latest = new Map<string, any>();
  for (const attempt of attempts ?? []) {
    if (!latest.has(attempt.quiz_id)) latest.set(attempt.quiz_id, attempt);
  }
  const completed = (attempts ?? []).filter((a: any) => a.status === 'submitted');
  const average = completed.length
    ? Math.round(completed.reduce((sum: number, a: any) => sum + Number(a.pct ?? 0), 0) / completed.length)
    : null;

  return <div dir="rtl" className="space-y-5">
    <header className="rounded-3xl bg-gradient-to-l from-slate-950 via-blue-950 to-blue-800 p-6 text-white">
      <p className="text-xs font-bold tracking-widest text-amber-300">ABASS ACADEMY · SMART ASSESSMENT</p>
      <h1 className="mt-2 text-2xl font-extrabold">الاختبارات الذكية</h1>
      <p className="mt-2 text-sm leading-7 text-blue-100">اختبارات منشورة ومناسبة لصفك والكورسات المفعّلة لحسابك، مع متابعة محاولاتك ونتائجك.</p>
      <p className="mt-3 text-sm font-bold text-amber-200">{grade}</p>
    </header>

    <section className="grid gap-3 sm:grid-cols-3">
      <div className="card"><p className="text-sm text-slate-600">الاختبارات المتاحة</p><p className="text-2xl font-extrabold">{(quizzes ?? []).length}</p></div>
      <div className="card"><p className="text-sm text-slate-600">المحاولات المكتملة</p><p className="text-2xl font-extrabold">{completed.length}</p></div>
      <div className="card"><p className="text-sm text-slate-600">متوسط نتائجك</p><p className="text-2xl font-extrabold">{average === null ? '—' : average + '%'}</p></div>
    </section>

    {weakTopics.length > 0 && <section className="card space-y-3 border-r-4 border-amber-400">
      <div>
        <p className="text-xs font-bold text-amber-700">توجيه تكيفي حسب أدائك</p>
        <h2 className="mt-1 text-lg font-extrabold">ابدأ بمراجعة الموضوعات التي تحتاج إلى تقوية</h2>
        <p className="mt-1 text-sm text-slate-600">استنادًا إلى نتائج محاولاتك السابقة: {weakTopics.join('، ')}.</p>
      </div>
      {adaptiveRecommendations.length ? <div className="grid gap-2 md:grid-cols-3">
        {adaptiveRecommendations.map(({ quiz, matched }: any) => <article key={quiz.id} className="rounded-xl bg-amber-50 p-3">
          <p className="font-bold">{quiz.title}</p>
          <p className="mt-1 text-xs text-slate-600">يراجع: {matched.join('، ')}</p>
          <Link href={'/dashboard/quizzes/' + quiz.id} className="mt-2 inline-flex text-sm font-bold text-sky-800 underline">ابدأ المراجعة</Link>
        </article>)}
      </div> : <p className="text-sm text-slate-600">لا يوجد اختبار منشور يغطي هذه الموضوعات حاليًا. سيظل ترشيحها ظاهرًا حتى يضيف المعلم اختبارًا معتمدًا لها.</p>}
    </section>}

    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-extrabold">اختبارات صفك</h2>
      <Link href="/dashboard/progress" className="text-sm font-bold text-sky-700 underline">عرض تقرير التقدم</Link>
    </div>

    {(quizzes ?? []).length ? <div className="grid gap-3 md:grid-cols-2">
      {(quizzes ?? []).map((quiz: any) => {
        const course: any = courseMap.get(quiz.course_id);
        const attempt = latest.get(quiz.id);
        return <article key={quiz.id} className="card flex flex-col gap-3">
          <div>
            <p className="text-xs font-bold text-amber-700">{course?.title ?? 'كورس اللغة العربية'}</p>
            <h3 className="mt-1 text-lg font-extrabold">{quiz.title}</h3>
            {quiz.description && <p className="mt-1 text-sm leading-6 text-slate-600">{quiz.description}</p>}
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-slate-600">
            <span className="rounded-full bg-slate-100 px-3 py-1">{quiz.time_limit_minutes ? quiz.time_limit_minutes + ' دقيقة' : 'بدون توقيت'}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1">{quiz.max_attempts ? quiz.max_attempts + ' محاولات كحد أقصى' : 'محاولات غير محدودة'}</span>
          </div>
          {attempt?.status === 'submitted' && <p className="text-sm font-bold text-emerald-700">آخر نتيجة: {attempt.pct ?? 0}%</p>}
          {attempt?.status === 'in_progress' && <p className="text-sm font-bold text-amber-700">لديك محاولة لم تُسلَّم بعد.</p>}
          <div className="mt-auto">
            <Link href={attempt?.status === 'in_progress' ? '/dashboard/attempts/' + attempt.id : '/dashboard/quizzes/' + quiz.id} className="btn-gold inline-flex">
              {attempt?.status === 'in_progress' ? 'استكمال الاختبار' : 'ابدأ الاختبار'}
            </Link>
          </div>
        </article>;
      })}
    </div> : <Empty>لا توجد اختبارات منشورة للكورسات المتاحة في صفك حتى الآن.</Empty>}

    <p className="text-xs leading-6 text-slate-500">تعتمد هذه الصفحة حاليًا على الاختبارات التي راجعها المعلم ونشرها في بنك الأسئلة؛ لن يظهر للطالب اختبار غير معتمد.</p>
  </div>;
}

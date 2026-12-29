import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
export const dynamic = 'force-dynamic';

// ملخص كل كورس: بنجمعه بثلاث استعلامات مجمّعة بدل نداء course_analytics لكل كورس.
async function courseSummaries(s: any, cs: any[]) {
  const ids = cs.map((c: any) => c.id);
  if (!ids.length) return [] as { c: any; r: any }[];
  const [enr, prog, atts] = await Promise.all([
    s.from('course_enrollments').select('course_id').in('course_id', ids),
    s.from('lesson_progress').select('completed, lessons!inner(course_id)').eq('completed', true).in('lessons.course_id', ids),
    s.from('quiz_attempts').select('pct, quizzes!inner(id,title,course_id)').eq('status', 'submitted').in('quizzes.course_id', ids)
  ]);
  if (enr.error || prog.error || atts.error) {
    return Promise.all(cs.map(async (c: any) => ({ c, r: (await s.rpc('course_analytics', { cid: c.id })).data as any })));
  }
  const students = new Map<string, number>();
  for (const row of enr.data ?? []) students.set(row.course_id, (students.get(row.course_id) ?? 0) + 1);
  const completed = new Map<string, number>();
  for (const row of prog.data ?? []) {
    const cid = (row as any).lessons?.course_id;
    if (cid) completed.set(cid, (completed.get(cid) ?? 0) + 1);
  }
  const quizzesByCourse = new Map<string, Map<string, { title: string; attempts: number; sum: number }>>();
  for (const row of atts.data ?? []) {
    const q = (row as any).quizzes;
    if (!q?.course_id) continue;
    const bucket = quizzesByCourse.get(q.course_id) ?? new Map();
    const entry = bucket.get(q.id) ?? { title: q.title, attempts: 0, sum: 0 };
    entry.attempts += 1;
    if (row.pct != null) entry.sum += Number(row.pct);
    bucket.set(q.id, entry);
    quizzesByCourse.set(q.course_id, bucket);
  }
  return cs.map((c: any) => ({
    c,
    r: {
      students: students.get(c.id) ?? 0,
      lessons_completed: completed.get(c.id) ?? 0,
      quizzes: [...(quizzesByCourse.get(c.id)?.entries() ?? [])].map(([quiz_id, v]) => ({
        quiz_id, title: v.title, attempts: v.attempts,
        average_pct: v.attempts ? Math.round((v.sum / v.attempts) * 10) / 10 : null
      }))
    }
  }));
}
// أرقام الصفحة الرئيسية بتتجمّع مرة واحدة كل ٣٠ ثانية بدل ما تتجاب مع كل فتحة.
const loadStats = unstable_cache(async (accessToken: string) => {
  const s = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { global: { headers: { Authorization: 'Bearer ' + accessToken } }, auth: { persistSession: false, autoRefreshToken: false } }
  );
  const cnt = async (t: string) => (await s.from(t).select('id', { count: 'exact', head: true })).count ?? 0;
  const [courses, lessonRows, quizzes, att, studs, pending, csRes] = await Promise.all([
    cnt('courses'),
    s.from('lessons').select('status,video_url,video_path'),
    cnt('quizzes'),
    s.from('quiz_attempts').select('pct').eq('status', 'submitted'),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', false),
    s.from('courses').select('id,title,status').order('created_at', { ascending: false }).limit(5)
  ]);
  const lessonStats = lessonRows.data ?? [];
  const pcts = (att.data ?? []).map((x: any) => Number(x.pct));
  const publishedStats = lessonStats.filter((lesson: any) => lesson.status === 'published');
  const withVideo = publishedStats.filter((lesson: any) => String(lesson.video_url ?? '').trim() || String(lesson.video_path ?? '').trim()).length;
  return {
    courses,
    quizzes,
    students: studs.count,
    pendingCount: pending.count ?? 0,
    lessons: lessonStats.length,
    publishedLessons: publishedStats.length,
    publishedWithoutVideo: Math.max(0, publishedStats.length - withVideo),
    avg: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null,
    per: await courseSummaries(s, csRes.data ?? [])
  };
}, ['admin-dashboard-stats'], { revalidate: 30 });

export default async function A() {
  const { profile } = await requireStaff();
  const { data: sess } = await db().auth.getSession();
  const stats = await loadStats(sess?.session?.access_token ?? '');
  const { courses, quizzes, students: studs, pendingCount, lessons, publishedLessons, publishedWithoutVideo, avg, per } = stats;
  const box = (title: string, value: any, note: string, href: string) => <Link href={href} className="card block transition hover:-translate-y-0.5 hover:shadow-md"><div className="text-sm font-semibold text-slate-600">{title}</div><div className="mt-2 text-3xl font-extrabold text-navy">{value ?? '—'}</div><div className="mt-1 text-xs text-slate-500">{note}</div></Link>;
  const shortcuts = [
    { href: '/admin/courses', title: 'الصفوف والكورسات', desc: 'إضافة الكورسات وترتيبها حسب الصف والفرع.', icon: '📚' },
    { href: '/admin/questions', title: 'بنك الأسئلة', desc: 'تنظيم الأسئلة وتجهيزها للاختبارات.', icon: '✍️' },
    { href: '/admin/battle', title: 'معركة الإعراب', desc: 'إنشاء مسابقة مباشرة بفريقين وشاشة سبورة.', icon: '⚔️' },
    { href: '/admin/motion-studio', title: 'استوديو موشن جرافيك', desc: 'تحويل نصوص الدروس إلى مشاهد تعليمية متحركة.', icon: '🎬' },
    { href: '/admin/library', title: 'المكتبة التعليمية', desc: 'إدارة ملفات ومصادر الشرح.', icon: '🗂️' },
    { href: '/admin/announcements', title: 'الإعلانات', desc: 'نشر التنبيهات والتعليمات للطلاب.', icon: '📢' },
    ...(profile.role === 'admin' ? [
      { href: '/admin/students', title: 'الطلاب والمستخدمون', desc: 'إنشاء الحسابات وتفعيلها وتنظيم الصفوف.', icon: '👥' },
      { href: '/admin/reports', title: 'تقارير الطلاب', desc: 'متابعة الأداء والنتائج.', icon: '📊' },
      { href: '/admin/messages', title: 'الرسائل', desc: 'متابعة رسائل الطلاب.', icon: '✉️' },
      { href: '/admin/password-requests', title: 'استعادة كلمات المرور', desc: 'مراجعة طلبات الطلاب دون رسائل بريد.', icon: '🔐' },
    ] : []),
  ];
  return <div className="space-y-6" dir="rtl">
    <section className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-bold text-gold-700">لوحة التحكم</p><h2 className="text-2xl font-extrabold text-navy">مرحبًا بك في إدارة الأكاديمية</h2><p className="mt-1 text-sm text-slate-600">ملخص سريع لحالة المحتوى والطلاب.</p></div><span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold text-navy">{profile.role === 'admin' ? 'صلاحية مدير' : 'صلاحية معلم'}</span></section>
    {profile.role === 'admin' && pendingCount > 0 && <Link href="/admin/students?status=pending" className="card flex flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50">
      <span className="font-bold text-amber-900">🔔 عندك {pendingCount} حساب بانتظار التفعيل — الطالب مش قادر يدخل قبل ما تفتحه.</span>
      <span className="btn-gold">راجع الطلبات</span>
    </Link>}
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {profile.role === 'admin' && box('بانتظار التفعيل', pendingCount, pendingCount ? 'حسابات جديدة محتاجة مراجعتك' : 'مفيش حسابات معلقة', '/admin/students?status=pending')}
      {box('الكورسات', courses, 'إجمالي الكورسات', '/admin/courses')}
      {box('الدروس', lessons, 'إجمالي الدروس', '/admin/courses')}
      {box('الدروس المنشورة', publishedLessons, 'متاحة للطلاب', '/admin/courses')}
      {box('دروس بلا فيديو', publishedWithoutVideo, 'من إجمالي الدروس المنشورة', '/admin/courses')}
      {box('الاختبارات', quizzes, 'الاختبارات المنشأة', '/admin/questions')}
      {box('الطلاب', studs, 'حسابات الطلاب', profile.role === 'admin' ? '/admin/students' : '/admin')}
      {box('متوسط النتائج', avg != null ? avg + '%' : null, 'للمحاولات المسلّمة', profile.role === 'admin' ? '/admin/reports' : '/admin')}
    </section>
    <section><div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-xl font-extrabold text-navy">الوصول السريع</h3><span className="text-xs text-slate-500">اختر القسم المطلوب</span></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {shortcuts.map(item => <Link key={item.href} href={item.href} className="card flex gap-3 transition hover:-translate-y-0.5 hover:shadow-md"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold/15 text-xl">{item.icon}</span><span><b className="block text-navy">{item.title}</b><span className="mt-1 block text-sm text-slate-600">{item.desc}</span></span></Link>)}
    </div></section>
    <section className="space-y-3"><div><h3 className="text-xl font-extrabold text-navy">ملخص الكورسات</h3><p className="text-sm text-slate-600">أحدث الكورسات المسجلة وحالة تقدم الطلاب.</p></div>
      {per.length ? per.map(({ c, r }) => <article key={c.id} className="card space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-navy">{c.title}</b><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{c.status === 'published' ? 'منشور' : 'مسودة'}</span></div><div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600"><span>طلاب مسجلون: <b className="text-navy">{r?.students ?? 0}</b></span><span>دروس مكتملة: <b className="text-navy">{r?.lessons_completed ?? 0}</b></span></div>{(r?.quizzes ?? []).length > 0 && <ul className="space-y-1 border-t border-slate-100 pt-2 text-sm">{(r.quizzes ?? []).map((q: any) => <li key={q.quiz_id}>{q.title}: {q.attempts} محاولة · متوسط {q.average_pct ?? '—'}%</li>)}</ul>}</article>) : <div className="card text-sm text-slate-500">لا توجد كورسات مسجلة حتى الآن.</div>}
    </section>
  </div>;
}
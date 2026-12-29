import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export default async function A() {
  const { profile } = await requireStaff();
  const s = db();
  const cnt = async (t: string) => (await s.from(t).select('id', { count: 'exact', head: true })).count ?? 0;
  const [courses, lessonRows, quizzes, att, studs, pending] = await Promise.all([
    cnt('courses'),
    s.from('lessons').select('status,video_url,video_path'),
    cnt('quizzes'),
    s.from('quiz_attempts').select('pct').eq('status', 'submitted'),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    s.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', false)
  ]);
  const pendingCount = pending.count ?? 0;
  const lessonStats = lessonRows.data ?? [];
  const lessons = lessonStats.length;
  const publishedLessons = lessonStats.filter((lesson: any) => lesson.status === 'published').length;
  const lessonsWithVideo = lessonStats.filter((lesson: any) =>
    lesson.status === 'published' && (String(lesson.video_url ?? '').trim() || String(lesson.video_path ?? '').trim())
  ).length;
  const publishedWithoutVideo = Math.max(0, publishedLessons - lessonsWithVideo);
  const pcts = (att.data ?? []).map((x: any) => Number(x.pct));
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const { data: cs } = await s.from('courses').select('id,title,status').order('created_at', { ascending: false }).limit(5);
  const per = await Promise.all((cs ?? []).map(async (c: any) => ({ c, r: (await s.rpc('course_analytics', { cid: c.id })).data as any })));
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
      {box('الطلاب', studs.count, 'حسابات الطلاب', profile.role === 'admin' ? '/admin/students' : '/admin')}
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
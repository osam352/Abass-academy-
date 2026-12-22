import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
export default async function StudentExamResultsPage() {
  const { user, profile } = await requireUser();
  let query = db().from('exam_attempts').select('id, exam_title, grade, score, max_score, pct, submitted_at').eq('user_id', user.id).order('submitted_at', { ascending: false }).limit(50);
  if (profile.role === 'student') query = query.eq('grade', profile.grade || '__no_grade__');
  const { data: attempts, error } = await query;
  return <div className="mx-auto max-w-4xl space-y-5" dir="rtl">
    <div className="rounded-3xl bg-gradient-to-l from-[#0d2856] to-[#27618d] p-6 text-white"><h1 className="text-2xl font-black">سجل اختباراتي</h1><p className="mt-2 text-white/80">نتائج اختبارات صفك الدراسي.</p></div>
    {error ? <div className="card text-rose-700">تعذر تحميل النتائج حاليًا.</div> : !attempts?.length ? <div className="card space-y-3 text-center"><p className="font-bold">لم تسجل أي نتيجة حتى الآن.</p><Link className="btn-gold inline-block" href="/dashboard/quizzes">اذهب إلى قسم الامتحانات</Link></div> :
      <div className="space-y-3">{attempts.map(a=><article key={a.id} className="card flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-black text-navy">{a.exam_title}</h2><p className="mt-1 text-sm text-slate-500">{a.grade} · {new Date(a.submitted_at).toLocaleString('ar-EG')}</p></div><div className="text-left"><div className="text-2xl font-black text-navy">{a.score} / {a.max_score}</div><div className="text-sm font-bold text-emerald-700">{Number(a.pct).toFixed(0)}٪</div></div></article>)}</div>}
    <Link href="/dashboard" className="inline-block font-bold text-navy underline">العودة إلى لوحة الطالب</Link>
  </div>;
}

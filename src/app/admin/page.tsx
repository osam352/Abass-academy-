import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export default async function A() {
  const { profile } = await requireStaff();
  const s = db();
  const cnt = async (t: string) => (await s.from(t).select('id', { count: 'exact', head: true })).count ?? 0;
  const [courses, lessons, quizzes, att, studs] = await Promise.all([cnt('courses'), cnt('lessons'), cnt('quizzes'), s.from('quiz_attempts').select('pct').eq('status', 'submitted'), s.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student')]);
  const pcts = (att.data ?? []).map((x: any) => Number(x.pct));
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const { data: cs } = await s.from('courses').select('id,title');
  const per = await Promise.all((cs ?? []).map(async (c: any) => ({ c, r: (await s.rpc('course_analytics', { cid: c.id })).data as any })));
  const box = (t: string, v: any) => <div className="card"><div className="text-sm">{t}</div><div className="text-3xl font-extrabold">{v ?? '—'}</div></div>;
  return (<div className="space-y-6"><h1 className="text-2xl font-extrabold">لوحة الإدارة ({profile.role === 'admin' ? 'مدير' : 'معلم'})</h1>
    <div className="grid gap-3 md:grid-cols-5">{box('الكورسات', courses)}{box('الدروس', lessons)}{box('الاختبارات', quizzes)}{box('الطلاب', studs.count)}{box('متوسط النتائج', avg != null ? avg + '%' : null)}</div>
    <h2 className="text-xl font-extrabold">تحليلات الكورسات</h2>
    {per.map(({ c, r }) => <div key={c.id} className="card"><b>{c.title}</b><div>طلاب مسجلون: {r?.students ?? 0} · دروس مكتملة: {r?.lessons_completed ?? 0}</div>
      <ul className="text-sm">{(r?.quizzes ?? []).map((q: any) => <li key={q.quiz_id}>{q.title}: {q.attempts} محاولة، متوسط {q.average_pct ?? '—'}%</li>)}</ul></div>)}</div>);
}

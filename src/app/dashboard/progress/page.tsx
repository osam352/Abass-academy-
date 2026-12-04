import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, fmt } from '@/components';
import { pct } from '@/lib/ar';

export const dynamic = 'force-dynamic';
export default async function P() {
  const { user } = await requireUser();
  const { data } = await db().rpc('student_analytics', { uid: user.id });
  const a: any = data ?? { courses: [], attempts: [], weak_topics: [] };
  return (<div className="space-y-4"><h1 className="text-2xl font-extrabold">تقدمي</h1>
    <div className="card"><b>متوسط الاختبارات:</b> {a.average_pct ?? '—'}</div>
    {a.courses.length ? a.courses.map((c: any) => <div key={c.course_id} className="card"><b>{c.title}</b><div>{c.lessons_done}/{c.lessons_total} دروس ({pct(c.lessons_done, c.lessons_total)}%)</div></div>) : <Empty>لم تسجل في كورس بعد.</Empty>}
    <h2 className="font-extrabold">نتائج الاختبارات</h2>
    {a.attempts.length ? <ul className="card space-y-1">{a.attempts.map((t: any, i: number) => <li key={i}>{t.title}: {t.pct}% — {fmt(t.at)}</li>)}</ul> : <Empty>لا نتائج بعد.</Empty>}
    <div className="card"><b>موضوعات للمراجعة:</b> {a.weak_topics.length ? a.weak_topics.join('، ') : 'لا يوجد ضعف ظاهر'}</div></div>);
}

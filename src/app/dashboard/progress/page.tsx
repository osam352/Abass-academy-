import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, fmt } from '@/components';
import { pct } from '@/lib/ar';
export const dynamic = 'force-dynamic';
export default async function P() {
  const { user, profile } = await requireUser();
  const supabase = db();
  const { data } = await supabase.rpc('student_analytics', { uid: user.id });
  const a: any = data ?? { courses: [], attempts: [], weak_topics: [] };
  let courses = a.courses ?? [];
  let attempts = a.attempts ?? [];
  if (profile.role === 'student') {
    const { data: gradeCourses } = await supabase.from('courses').select('id').eq('grade', profile.grade || '__no_grade__').eq('status', 'published');
    const ids = (gradeCourses ?? []).map((row:any)=>row.id);
    const allowed = new Set(ids);
    courses = courses.filter((course:any)=>allowed.has(course.course_id));
    if (ids.length) {
      const { data: gradeQuizzes } = await supabase.from('quizzes').select('id').in('course_id', ids);
      const quizIds = new Set((gradeQuizzes ?? []).map((quiz:any)=>quiz.id));
      attempts = attempts.filter((attempt:any)=>quizIds.has(attempt.quiz_id));
    } else attempts = [];
  }
  return <div className="space-y-4"><h1 className="text-2xl font-extrabold">تقدمي</h1>
    <div className="card"><b>متوسط الاختبارات:</b> {a.average_pct ?? '—'}</div>
    {courses.length ? courses.map((c:any)=><div key={c.course_id} className="card"><b>{c.title}</b><div>{c.lessons_done}/{c.lessons_total} دروس ({pct(c.lessons_done,c.lessons_total)}%)</div></div>) : <Empty>لا توجد دروس مسجلة في صفك حتى الآن.</Empty>}
    <h2 className="font-extrabold">نتائج الاختبارات</h2>
    {attempts.length ? <ul className="card space-y-1">{attempts.map((t:any,i:number)=><li key={i}>{t.title}: {t.pct}% — {fmt(t.at)}</li>)}</ul> : <Empty>لا نتائج بعد.</Empty>}
    <div className="card"><b>موضوعات للمراجعة:</b> {a.weak_topics.length ? a.weak_topics.join('، ') : 'لا يوجد ضعف ظاهر'}</div>
  </div>;
}

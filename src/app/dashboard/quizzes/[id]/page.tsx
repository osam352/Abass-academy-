import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { Err, fmt } from '@/components';
import Link from 'next/link';

async function start(fd: FormData) {
  'use server';
  const id = String(fd.get('id'));
  const { data, error } = await db().rpc('start_quiz_attempt', { qid: id });
  if (error) redirect(`/dashboard/quizzes/${id}?error=` + encodeURIComponent(error.message));
  redirect(`/dashboard/attempts/${data}`);
}
export const dynamic = 'force-dynamic';
export default async function Q({ params, searchParams }: { params: { id: string }; searchParams: { error?: string } }) {
  const { user, profile } = await requireUser();
  const s = db();
  const { data: q } = await s.from('quizzes').select('*').eq('id', params.id).maybeSingle();
  if (!q) notFound();

  const { data: course } = await s.from('courses').select('id,slug,is_free').eq('id', q.course_id).maybeSingle();
  if (!course) notFound();
  const { data: enrollment } = await s.from('course_enrollments')
    .select('course_id').eq('course_id', course.id).eq('user_id', user.id).maybeSingle();
  if (!(isStaffProfile(profile) || course.is_free === true || !!enrollment)) {
    redirect(`/dashboard/courses/${course.slug}`);
  }

  const [{ count }, att] = await Promise.all([
    s.from('questions').select('id', { count: 'exact', head: true }).eq('quiz_id', q.id),
    s.from('quiz_attempts').select('id,status,pct,submitted_at').eq('quiz_id', q.id).eq('user_id', user.id).order('started_at', { ascending: false }),
  ]);
  return (<div className="space-y-4"><Err sp={searchParams} /><h1 className="text-3xl font-extrabold">{q.title}</h1>
    <div className="card">{count} أسئلة{q.questions_per_attempt && q.questions_per_attempt < (count ?? 0) ? ` · ${q.questions_per_attempt} منها في كل محاولة` : ''} · {q.time_limit_minutes ? `${q.time_limit_minutes} دقائق` : 'بدون وقت'} · {q.max_attempts ? `${q.max_attempts} محاولات كحد أقصى` : 'محاولات غير محدودة'}</div>
    <form action={start}><input type="hidden" name="id" value={q.id} /><button className="btn-gold">ابدأ الاختبار</button></form>
    <h2 className="font-extrabold">محاولاتك السابقة</h2>
    {(att.data ?? []).length ? <ul className="card space-y-1">{att.data!.map((a: any) => <li key={a.id}><Link className="underline" href={`/dashboard/attempts/${a.id}`}>{a.status === 'submitted' ? `${a.pct}% — ${fmt(a.submitted_at)}` : 'قيد الحل'}</Link></li>)}</ul> : <div className="card">لا توجد محاولات.</div>}</div>);
}

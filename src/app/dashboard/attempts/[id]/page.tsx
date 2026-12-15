import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Err } from '@/components';
import { QTYPES } from '@/lib/ar';
import QuestionByQuestion from './question-by-question';

async function submit(fd: FormData) {
  'use server';
  const id = String(fd.get('id'));
  const answers: any[] = [];
  for (const [k, v] of fd.entries()) {
    if (k.startsWith('o_') && v) answers.push({ question_id: k.slice(2), option_id: String(v) });
    if (k.startsWith('t_') && String(v).trim()) answers.push({ question_id: k.slice(2), answer_text: String(v) });
  }
  const { error } = await db().rpc('submit_quiz_attempt', { aid: id, answers });
  redirect(`/dashboard/attempts/${id}` + (error ? '?error=' + encodeURIComponent(error.message) : ''));
}
export const dynamic = 'force-dynamic';
export default async function A({ params, searchParams }: { params: { id: string }; searchParams: { error?: string } }) {
  const { user } = await requireUser();
  const s = db();
  const { data: a } = await s.from('quiz_attempts').select('*').eq('id', params.id).eq('user_id', user.id).maybeSingle();
  if (!a) notFound();
  const { data: q } = await s.from('quizzes').select('title,time_limit_minutes').eq('id', a.quiz_id).single();
  if (a.status === 'in_progress') {
    const { data: selectedRows } = await s.from('quiz_attempt_questions')
      .select('question_id,position').eq('attempt_id', a.id).order('position');
    const selectedIds = (selectedRows ?? []).map((row: any) => row.question_id);
    const { data: selectedQuestions } = selectedIds.length
      ? await s.from('questions').select('id,type,prompt,question_options(id,label,position)').in('id', selectedIds)
      : { data: [] as any[] };
    const questionMap = new Map((selectedQuestions ?? []).map((question: any) => [question.id, question]));
    const qs = (selectedRows ?? []).map((row: any) => questionMap.get(row.question_id)).filter(Boolean);
    const end = q?.time_limit_minutes ? new Date(new Date(a.started_at).getTime() + q.time_limit_minutes * 60000) : null;
    return (<div className="space-y-4"><Err sp={searchParams} /><h1 className="text-2xl font-extrabold">{q?.title}</h1>
      {end && <div className="card">الوقت ينتهي عند {end.toLocaleTimeString('ar-EG')}. التسليم المتأخر يُعلَّم في النتيجة.</div>}
      <QuestionByQuestion attemptId={a.id} questions={qs as any[]} submitAction={submit} /></div>);
  }
  const rev = await s.rpc('get_attempt_review', { aid: a.id });
  const topics = Object.entries((a.topic_stats ?? {}) as Record<string, { correct: number; total: number }>);
  return (<div className="space-y-4"><h1 className="text-2xl font-extrabold">نتيجة: {q?.title}</h1>
    <div className="card text-center"><div className="text-5xl font-extrabold text-gold-600">{a.pct}%</div><div>{a.score} من {a.max_score}</div></div>
    {topics.length > 0 && <div className="card"><b>حسب الموضوع</b><ul className="mt-1">{topics.map(([t, v]) => <li key={t}>{t}: {v.correct}/{v.total}</li>)}</ul></div>}
    {rev.error ? <div className="card">{rev.error.message}</div> : (rev.data as any[]).map((r, i) => (<div key={r.question_id} className={`card ${r.is_correct ? 'border-green-400' : 'border-red-400'}`}>
      <p className="font-bold">{i + 1}. {r.prompt}</p><p>إجابتك: {r.your_answer ?? '— لم تُجب'} {r.is_correct ? '✓' : '✗'}</p>{!r.is_correct && <p>الإجابة الصحيحة: {r.correct_answer}</p>}{r.explanation && <p className="text-sm text-navy/70">{r.explanation}</p>}</div>))}</div>);
}

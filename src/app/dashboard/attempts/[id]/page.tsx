import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Err } from '@/components';
import { QTYPES } from '@/lib/ar';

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
    const { data: selectedRows, error: selectionError } = await s.from('quiz_attempt_questions')
      .select('question_id,position')
      .eq('attempt_id', a.id)
      .order('position');
    // Until the additive migration is applied, keep legacy attempts usable.
    const selectedIds = !selectionError && selectedRows?.length
      ? selectedRows.map((row: any) => row.question_id)
      : null;
    const { data: questionRows } = selectedIds
      ? await s.from('questions')
          .select('id,type,prompt,position,question_options(id,label,position)')
          .in('id', selectedIds)
      : await s.from('questions')
          .select('id,type,prompt,position,question_options(id,label,position)')
          .eq('quiz_id', a.quiz_id)
          .order('position');
    const positionById = new Map((selectedRows ?? []).map((row: any) => [row.question_id, row.position]));
    const qs = [...(questionRows ?? [])].sort(
      (left: any, right: any) =>
        selectedIds
          ? Number(positionById.get(left.id) ?? 0) - Number(positionById.get(right.id) ?? 0)
          : Number(left.position) - Number(right.position)
    );
    const end = q?.time_limit_minutes ? new Date(new Date(a.started_at).getTime() + q.time_limit_minutes * 60000) : null;
    return (<div className="space-y-4"><Err sp={searchParams} /><h1 className="text-2xl font-extrabold">{q?.title}</h1>
      {end && <div className="card">الوقت ينتهي عند {end.toLocaleTimeString('ar-EG')}. التسليم المتأخر يُعلَّم في النتيجة.</div>}
      <form action={submit} className="space-y-4"><input type="hidden" name="id" value={a.id} />
        {qs.map((x: any, i: number) => (<div key={x.id} className="card"><div className="text-xs text-gold-600">{QTYPES[x.type]}</div><p className="font-bold">{i + 1}. {x.prompt}</p>
          {x.question_options?.length ? <div className="mt-2 space-y-1">{[...x.question_options].sort((p: any, r: any) => p.position - r.position).map((o: any) => <label key={o.id} className="flex items-center gap-2"><input type="radio" name={`o_${x.id}`} value={o.id} />{o.label}</label>)}</div> : <input name={`t_${x.id}`} className="input mt-2" />}</div>))}
        <button className="btn-gold">تسليم الإجابات</button></form></div>);
  }
  const rev = await s.rpc('get_attempt_review', { aid: a.id });
  const topics = Object.entries((a.topic_stats ?? {}) as Record<string, { correct: number; total: number }>);
  return (<div className="space-y-4"><h1 className="text-2xl font-extrabold">نتيجة: {q?.title}</h1>
    <div className="card text-center"><div className="text-5xl font-extrabold text-gold-600">{a.pct}%</div><div>{a.score} من {a.max_score}</div></div>
    {topics.length > 0 && <div className="card"><b>حسب الموضوع</b><ul className="mt-1">{topics.map(([t, v]) => <li key={t}>{t}: {v.correct}/{v.total}</li>)}</ul></div>}
    {rev.error ? <div className="card">{rev.error.message}</div> : (rev.data as any[]).map((r, i) => (<div key={r.question_id} className={`card ${r.is_correct ? 'border-green-400' : 'border-red-400'}`}>
      <p className="font-bold">{i + 1}. {r.prompt}</p><p>إجابتك: {r.your_answer ?? '— لم تُجب'} {r.is_correct ? '✓' : '✗'}</p>{!r.is_correct && <p>الإجابة الصحيحة: {r.correct_answer}</p>}{r.explanation && <p className="text-sm text-navy/70">{r.explanation}</p>}</div>))}</div>);
}

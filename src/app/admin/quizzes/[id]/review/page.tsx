import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err } from '@/components';
import { done, str, num } from '@/lib/admin';
import { QTYPES } from '@/lib/ar';

async function grade(fd: FormData) {
  'use server';
  await requireStaff();
  const attempt = str(fd, 'attempt');
  const question = str(fd, 'question');
  const quiz = str(fd, 'quiz');
  const points = num(fd, 'points');
  if (points === null || points < 0) {
    await done(Promise.resolve({ error: { message: 'اكتب درجة صحيحة للسؤال.' } }), '/admin/quizzes/' + quiz + '/review');
    return;
  }
  const { error } = await db().rpc('grade_attempt_answer', { aid: attempt, qid: question, pts: points });
  await done(Promise.resolve({ error }), '/admin/quizzes/' + quiz + '/review', 'تم حفظ درجة السؤال');
}

export const dynamic = 'force-dynamic';
export default async function Review({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: quiz } = await s.from('quizzes').select('id,title,course_id').eq('id', params.id).maybeSingle();
  if (!quiz) notFound();
  const { data: pending } = await s.from('quiz_answers')
    .select('id,attempt_id,question_id,answer_text,points_awarded,questions(prompt,type,points),quiz_attempts!inner(quiz_id,user_id,status)')
    .eq('quiz_attempts.quiz_id', quiz.id)
    .is('is_correct', null)
    .eq('quiz_attempts.status', 'submitted')
    .order('attempt_id');
  const rows = (pending ?? []) as any[];
  const userIds = [...new Set(rows.map((r) => r.quiz_attempts?.user_id).filter(Boolean))];
  const { data: students } = userIds.length ? await s.from('profiles').select('id,full_name,grade').in('id', userIds) : { data: [] as any[] };
  const studentMap = new Map((students ?? []).map((x: any) => [x.id, x]));
  return (<div className="space-y-4"><Link href={'/admin/quizzes/' + quiz.id} className="underline">← الاختبار</Link>
    <h1 className="text-2xl font-extrabold">مراجعة الإجابات المقالية: {quiz.title}</h1>
    <Err sp={searchParams} />
    {rows.length === 0 ? <div className="card">لا توجد إجابات بانتظار المراجعة في هذا الاختبار.</div> : <>
      <div className="card text-sm">عدد الإجابات المنتظرة: <b>{rows.length}</b> — راجع كل إجابة وامنحها درجة السؤال كاملة أو جزءًا منها. النتيجة النهائية تُحدَّث تلقائيًا ويصل الطالب إشعار عند اكتمال المراجعة.</div>
      {rows.map((r) => { const student: any = studentMap.get(r.quiz_attempts?.user_id); const qu = Array.isArray(r.questions) ? r.questions[0] : r.questions; return (
        <form key={r.id} action={grade} className="card space-y-2">
          <input type="hidden" name="quiz" value={quiz.id} /><input type="hidden" name="attempt" value={r.attempt_id} /><input type="hidden" name="question" value={r.question_id} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-bold">{student?.full_name || 'طالب'} {student?.grade ? '· ' + student.grade : ''}</span><span className="text-slate-600">{QTYPES[qu?.type] || ''} · درجة السؤال {qu?.points}</span></div>
          <p className="font-bold">{qu?.prompt}</p>
          <p className="rounded-xl bg-slate-50 p-3">{r.answer_text || '— لم يُجب'}</p>
          <div className="flex items-end gap-2"><label className="text-sm">الدرجة<input name="points" type="number" min="0" max={qu?.points ?? 1} step="0.5" defaultValue={r.points_awarded ?? 0} className="input w-28" /></label><button className="btn">حفظ</button></div>
        </form>); })}
    </>}</div>);
}

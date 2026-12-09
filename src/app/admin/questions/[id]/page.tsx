import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str, num } from '@/lib/admin';

const splitLines = (value: string) => value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

async function saveQuestion(fd: FormData) {
  'use server';
  await requireStaff();
  const s = db();
  const id = str(fd, 'question');
  const quiz = str(fd, 'quiz');
  const type = str(fd, 'type');
  const accepted = splitLines(str(fd, 'answers'));
  const keywords = splitLines(str(fd, 'keywords'));
  const needsOptions = type === 'mcq' || type === 'true_false' || type === 'parse';
  const correct = str(fd, 'correct');
  const { data: selectedOption } = needsOptions ? await s.from('question_options').select('id').eq('id', correct).eq('question_id', id).maybeSingle() : { data: null };
  if (needsOptions && !selectedOption) {
    await done(Promise.resolve({ error: { message: 'اختر إجابة صحيحة من الخيارات الموجودة.' } }), '/admin/questions/' + id);
  }
  if (!needsOptions && accepted.length === 0 && keywords.length === 0) {
    await done(Promise.resolve({ error: { message: 'أضف إجابة مقبولة أو كلمة مفتاحية واحدة على الأقل.' } }), '/admin/questions/' + id);
  }
  const { error: questionError } = await s.from('questions').update({
    prompt: str(fd, 'prompt'), topic: str(fd, 'topic') || 'عام',
    points: num(fd, 'points') ?? 1, position: num(fd, 'position') ?? 0
  }).eq('id', id).eq('quiz_id', quiz);
  if (questionError) await done(Promise.resolve({ error: questionError }), '/admin/questions/' + id);
  const { error: keyError } = await s.from('question_keys').upsert({
    question_id: id, correct_option_id: needsOptions ? correct : null,
    accepted_answers: needsOptions ? [] : accepted, keywords, explanation: str(fd, 'explanation')
  }, { onConflict: 'question_id' });
  await done(Promise.resolve({ error: keyError }), '/admin/quizzes/' + quiz, 'تم حفظ السؤال والإجابة الصحيحة');
}

export const dynamic = 'force-dynamic';
export default async function EditQuestion({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: question } = await s.from('questions').select('*, question_keys(correct_option_id, accepted_answers, keywords, explanation), question_options(id,label,position)').eq('id', params.id).maybeSingle();
  if (!question) notFound();
  const key = Array.isArray(question.question_keys) ? question.question_keys[0] : question.question_keys;
  const opts = question.question_options ?? [];
  const needsOptions = ['mcq', 'true_false', 'parse'].includes(question.type);
  return <div dir="rtl" className="mx-auto max-w-4xl space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold text-amber-700">إدارة الاختبارات</p><h1 className="text-2xl font-extrabold">تعديل السؤال</h1></div><Link href={'/admin/quizzes/' + question.quiz_id} className="btn-ghost">العودة للاختبار</Link></div>
    <Err sp={searchParams} />
    <form action={saveQuestion} className="card grid gap-4 md:grid-cols-2">
      <input type="hidden" name="question" value={question.id} /><input type="hidden" name="quiz" value={question.quiz_id} /><input type="hidden" name="type" value={question.type} />
      <div className="md:col-span-2"><Field label="نص السؤال"><textarea name="prompt" required defaultValue={question.prompt} rows={4} className="input leading-8" /></Field></div>
      <Field label="الموضوع"><input name="topic" defaultValue={question.topic ?? 'عام'} className="input" /></Field>
      <Field label="الدرجة"><input name="points" type="number" min="0.5" step="0.5" defaultValue={question.points} className="input" /></Field>
      <Field label="الترتيب"><input name="position" type="number" defaultValue={question.position ?? 0} className="input" /></Field>
      {needsOptions ? <div className="md:col-span-2 space-y-3"><p className="font-bold">الاختيارات الحالية (للحفاظ على سجل إجابات الطلاب لا يتم تغيير نصوص الاختيارات هنا)</p><div className="grid gap-2">{opts.map((o: any) => <label key={o.id} className="flex items-center gap-2 rounded-xl border p-3"><input type="radio" name="correct" value={o.id} defaultChecked={o.id === key?.correct_option_id} required /><span>{o.label}</span></label>)}</div><textarea name="options" readOnly value={opts.map((o: any) => o.label).join('\n')} className="hidden" /></div> : <><div className="md:col-span-2"><Field label="الإجابات المقبولة (كل إجابة في سطر)"><textarea name="answers" rows={4} defaultValue={(key?.accepted_answers ?? []).join('\n')} className="input" /></Field></div></>}
      <div className="md:col-span-2"><Field label="كلمات مفتاحية (كل كلمة في سطر)"><textarea name="keywords" rows={3} defaultValue={(key?.keywords ?? []).join('\n')} className="input" /></Field></div>
      <div className="md:col-span-2"><Field label="تفسير الإجابة بعد التسليم"><textarea name="explanation" rows={3} defaultValue={key?.explanation ?? ''} className="input leading-8" /></Field></div>
      <div className="md:col-span-2"><p className="text-sm text-slate-500">ملاحظة: الاختيارات نفسها معروضة دون تعديل حتى لا تتغير دلالة إجابات الطلاب السابقة. يمكنك تغيير الإجابة الصحيحة والتفسير والدرجات ونص السؤال.</p><button className="btn">حفظ التعديلات</button></div>
    </form>
  </div>;
}

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';
import { Err, Field } from '@/components';
import { done, str, num } from '@/lib/admin';
import { QTYPES } from '@/lib/ar';
import { redirect } from 'next/navigation';

async function saveQuiz(fd: FormData) {
  'use server';
  await requireStaff();
  const id = str(fd, 'quiz');
  await done(db().from('quizzes').update({
    title: str(fd, 'title'), description: str(fd, 'description'),
    time_limit_minutes: num(fd, 'minutes'), max_attempts: num(fd, 'attempts'),
    shuffle_questions: fd.get('shuffle') === 'on', review_allowed: fd.get('review') === 'on',
    status: str(fd, 'status') || 'draft'
  }).eq('id', id), '/admin/quizzes/' + id, 'تم حفظ إعدادات الاختبار');
}
const lines = (fd: FormData, k: string) => str(fd, k).split('\n').map((x) => x.trim()).filter(Boolean);
async function addQ(fd: FormData) {
  'use server';
  await requireStaff();
  const quiz = str(fd, 'quiz'), back = `/admin/quizzes/${quiz}`, type = str(fd, 'type'), s = db();
  const opts = type === 'true_false' ? ['صح', 'خطأ'] : lines(fd, 'options');
  const needsOpts = type === 'mcq' || type === 'true_false' || type === 'parse';
  const answer = lines(fd, 'answers');
  if (needsOpts && (opts.length < 2 || !answer[0])) redirect(back + '?error=' + encodeURIComponent('اكتب خيارين على الأقل وحدد الإجابة الصحيحة (نص الخيار نفسه) في خانة الإجابات'));
  if (needsOpts && !opts.includes(answer[0])) redirect(back + '?error=' + encodeURIComponent('الإجابة الصحيحة يجب أن تطابق أحد الخيارات'));
  if (!needsOpts && answer.length === 0 && lines(fd, 'keywords').length === 0) redirect(back + '?error=' + encodeURIComponent('اكتب إجابة مقبولة واحدة على الأقل'));
  const { data: q, error } = await s.from('questions').insert({ quiz_id: quiz, type, prompt: str(fd, 'prompt'), topic: str(fd, 'topic') || 'عام', points: num(fd, 'points') ?? 1, position: num(fd, 'position') ?? 0 }).select('id').single();
  if (error || !q) return done(Promise.resolve({ error: error ?? { message: 'فشل' } }), back);
  let correct: string | null = null;
  if (needsOpts) {
    const { data: o, error: e2 } = await s.from('question_options').insert(opts.map((label, i) => ({ question_id: q.id, label, position: i + 1 }))).select('id,label');
    if (e2) return done(Promise.resolve({ error: e2 }), back);
    correct = o!.find((x: any) => x.label === answer[0])?.id ?? null;
  }
  await done(s.from('question_keys').insert({ question_id: q.id, correct_option_id: correct, accepted_answers: needsOpts ? [] : answer, keywords: lines(fd, 'keywords'), explanation: str(fd, 'explanation') }), back, 'تمت إضافة السؤال');
}
async function delQ(fd: FormData) { 'use server'; await requireStaff(); await done(db().from('questions').delete().eq('id', str(fd, 'id')), `/admin/quizzes/${str(fd, 'quiz')}`, 'تم الحذف'); }

export const dynamic = 'force-dynamic';
export default async function QP({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: q } = await s.from('quizzes').select('*').eq('id', params.id).maybeSingle();
  if (!q) notFound();
  const { data: qs } = await s.from('questions').select('*, question_keys(correct_option_id, accepted_answers, keywords), question_options(id,label)').eq('quiz_id', q.id).order('position');
  return (<div className="space-y-4"><Link href={`/admin/courses/${q.course_id}`} className="underline">← الكورس</Link><h1 className="text-2xl font-extrabold">{q.title}</h1><Err sp={searchParams} />
    <form action={saveQuiz} className="card grid gap-3 md:grid-cols-2"><input type="hidden" name="quiz" value={q.id} /><h2 className="font-extrabold md:col-span-2">إعدادات الاختبار</h2><Field label="عنوان الاختبار"><input name="title" required defaultValue={q.title} className="input" /></Field><Field label="المدة بالدقائق"><input name="minutes" type="number" min="1" max="300" defaultValue={q.time_limit_minutes ?? ''} className="input" /></Field><div className="md:col-span-2"><Field label="وصف الاختبار"><textarea name="description" rows={2} defaultValue={q.description ?? ''} className="input" /></Field></div><Field label="أقصى عدد للمحاولات"><input name="attempts" type="number" min="1" defaultValue={q.max_attempts ?? ''} className="input" /></Field><Field label="حالة الاختبار"><select name="status" defaultValue={q.status} className="input"><option value="draft">مسودة</option><option value="published">منشور</option></select></Field><label className="flex gap-2"><input type="checkbox" name="shuffle" defaultChecked={q.shuffle_questions} /> ترتيب الأسئلة عشوائيًا</label><label className="flex gap-2"><input type="checkbox" name="review" defaultChecked={q.review_allowed} /> السماح بمراجعة الإجابات</label><button className="btn md:col-span-2">حفظ إعدادات الاختبار</button></form>
    {(qs ?? []).map((x: any, i: number) => { const k = Array.isArray(x.question_keys) ? x.question_keys[0] : x.question_keys; const ans = x.question_options?.find((o: any) => o.id === k?.correct_option_id)?.label ?? (k?.accepted_answers ?? []).join(' / ') ?? ''; return (
      <div key={x.id} className="card flex justify-between"><div><span className="text-xs text-gold-600">{QTYPES[x.type]} · {x.topic}</span><p className="font-bold">{i + 1}. {x.prompt}</p><p className="text-sm">الإجابة: {ans || (k?.keywords ?? []).join(' / ')}</p><Link href={'/admin/questions/' + x.id} className="mt-2 inline-block text-sm font-bold text-sky-700 underline">تعديل السؤال والإجابة</Link></div>
        <form action={delQ}><input type="hidden" name="quiz" value={q.id} /><input type="hidden" name="id" value={x.id} /><button className="btn-ghost text-red-700">حذف</button></form></div>); })}
    <form action={addQ} className="card grid gap-3 md:grid-cols-2"><input type="hidden" name="quiz" value={q.id} /><h2 className="font-extrabold md:col-span-2">سؤال جديد</h2>
      <Field label="النوع"><select name="type" className="input">{Object.entries(QTYPES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field><Field label="الموضوع (للتحليل)"><input name="topic" className="input" /></Field>
      <div className="md:col-span-2"><Field label="نص السؤال"><textarea name="prompt" required className="input" /></Field></div>
      <Field label="الخيارات (سطر لكل خيار؛ للاختيار والإعراب)"><textarea name="options" rows={3} className="input" /></Field>
      <Field label="الإجابة الصحيحة (للخيارات: نص الخيار الصحيح. للنصية: سطر لكل إجابة مقبولة)"><textarea name="answers" rows={3} className="input" /></Field>
      <Field label="كلمات مفتاحية للإجابة القصيرة (سطر لكل كلمة؛ تكفي واحدة)"><textarea name="keywords" rows={2} className="input" /></Field><Field label="تفسير يظهر بعد التسليم"><textarea name="explanation" rows={2} className="input" /></Field>
      <Field label="الدرجة"><input name="points" type="number" step="0.5" min="0.5" defaultValue={1} className="input" /></Field><Field label="الترتيب"><input name="position" type="number" className="input" /></Field><button className="btn md:col-span-2">إضافة السؤال</button></form></div>);
}

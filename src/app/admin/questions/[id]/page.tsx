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
  const { data: questionRecord } = await s.from('questions').select('type').eq('id', id).eq('quiz_id', quiz).maybeSingle();
  if (!questionRecord) {
    await done(Promise.resolve({ error: { message: 'السؤال غير موجود داخل هذا الاختبار.' } }), '/admin/quizzes/' + quiz);
    return;
  }
  const type = questionRecord.type;
  const accepted = splitLines(str(fd, 'answers'));
  const newOptions = splitLines(str(fd, 'new_options'));
  const keywords = splitLines(str(fd, 'keywords'));
  const gradingMode = str(fd, 'grading_mode') || null;
  const requiredElements = splitLines(str(fd, 'required_elements'));
  const needsOptions = type === 'mcq' || type === 'true_false' || type === 'parse';
  const correct = str(fd, 'correct');
  const { data: selectedOption } = needsOptions ? await s.from('question_options').select('id').eq('id', correct).eq('question_id', id).maybeSingle() : { data: null };
  if (needsOptions && !selectedOption) {
    await done(Promise.resolve({ error: { message: 'اختر إجابة صحيحة من الخيارات الموجودة.' } }), '/admin/questions/' + id);
  }
  if (!needsOptions && accepted.length === 0 && keywords.length === 0) {
    await done(Promise.resolve({ error: { message: 'أضف إجابة مقبولة أو كلمة مفتاحية واحدة على الأقل.' } }), '/admin/questions/' + id);
  }
  if (gradingMode === 'auto_elements' && requiredElements.length === 0) {
    await done(Promise.resolve({ error: { message: 'التصحيح بالعناصر يحتاج عنصرًا واحدًا على الأقل.' } }), '/admin/questions/' + id);
  }
  if (gradingMode === 'auto_exact' && accepted.length === 0) {
    await done(Promise.resolve({ error: { message: 'التصحيح بالمطابقة يحتاج إجابة مقبولة واحدة على الأقل.' } }), '/admin/questions/' + id);
  }
  if (needsOptions) {
    for (const [name, value] of fd.entries()) {
      if (!name.startsWith('option_')) continue;
      const optionId = name.slice('option_'.length);
      const label = String(value).trim();
      const { data: existingOption } = await s.from('question_options').select('label').eq('id', optionId).eq('question_id', id).maybeSingle();
      if (!existingOption) {
        await done(Promise.resolve({ error: { message: 'أحد الاختيارات لم يعد موجودًا.' } }), '/admin/questions/' + id);
        return;
      }
      const original = existingOption.label;
      if (!label) await done(Promise.resolve({ error: { message: 'لا تترك نص أي اختيار فارغًا.' } }), '/admin/questions/' + id);
      if (label !== original) {
        const { data: used } = await s.from('quiz_answers').select('id').eq('option_id', optionId).limit(1);
        if (used?.length) await done(Promise.resolve({ error: { message: 'لا يمكن تغيير اختيار استُخدم في إجابات سابقة حتى لا تتغير دلالتها.' } }), '/admin/questions/' + id);
        const { error } = await s.from('question_options').update({ label }).eq('id', optionId).eq('question_id', id);
        if (error) await done(Promise.resolve({ error }), '/admin/questions/' + id);
      }
    }
    if (newOptions.length) {
      const { data: last } = await s.from('question_options').select('position').eq('question_id', id).order('position', { ascending: false }).limit(1).maybeSingle();
      const { error } = await s.from('question_options').insert(newOptions.map((label, index) => ({ question_id: id, label, position: (last?.position ?? 0) + index + 1 })));
      if (error) await done(Promise.resolve({ error }), '/admin/questions/' + id);
    }
  }
  const { error: questionError } = await s.from('questions').update({
    prompt: str(fd, 'prompt'), topic: str(fd, 'topic') || 'عام',
    points: num(fd, 'points') ?? 1, position: num(fd, 'position') ?? 0
  }).eq('id', id).eq('quiz_id', quiz);
  if (questionError) await done(Promise.resolve({ error: questionError }), '/admin/questions/' + id);
  const { error: keyError } = await s.from('question_keys').upsert({
    question_id: id, correct_option_id: needsOptions ? correct : null,
    accepted_answers: needsOptions ? [] : accepted, keywords, explanation: str(fd, 'explanation'),
    grading_mode: needsOptions ? 'auto_option' : gradingMode,
    required_elements: needsOptions ? [] : requiredElements
  }, { onConflict: 'question_id' });
  await done(Promise.resolve({ error: keyError }), '/admin/quizzes/' + quiz, 'تم حفظ السؤال والإجابة الصحيحة');
}

export const dynamic = 'force-dynamic';
export default async function EditQuestion({ params, searchParams }: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  await requireStaff();
  const s = db();
  const { data: question } = await s.from('questions').select('*, question_keys(correct_option_id, accepted_answers, keywords, explanation, grading_mode, required_elements), question_options(id,label,position)').eq('id', params.id).maybeSingle();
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
      {needsOptions ? <div className="md:col-span-2 space-y-3"><p className="font-bold">الاختيارات الحالية — اختر الإجابة الصحيحة وعدّل نص الاختيار إذا لم يكن مستخدمًا في إجابات سابقة.</p><div className="grid gap-2">{opts.map((o: any) => <div key={o.id} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[auto_1fr]"><input type="radio" name="correct" value={o.id} defaultChecked={o.id === key?.correct_option_id} required className="mt-3" /><div><input name={'option_' + o.id} defaultValue={o.label} className="input" /></div></div>)}</div><Field label="إضافة اختيارات جديدة (اختياري — اختيار واحد في كل سطر)"><textarea name="new_options" rows={3} className="input" /></Field></div> : <><div className="md:col-span-2"><Field label="الإجابات المقبولة (كل إجابة في سطر)"><textarea name="answers" rows={4} defaultValue={(key?.accepted_answers ?? []).join('\n')} className="input" /></Field></div></>}
      {!needsOptions && <><Field label="طريقة التصحيح"><select name="grading_mode" defaultValue={key?.grading_mode ?? ''} className="input"><option value="">تلقائي حسب النوع (الاستخراج والإكمال: مطابقة — الإجابة القصيرة: مراجعة المعلم)</option><option value="auto_exact">مطابقة إجابة مقبولة (بدائل صحيحة)</option><option value="auto_elements">عناصر إلزامية بدرجة جزئية</option><option value="manual">مراجعة المعلم</option></select></Field><Field label="العناصر الإلزامية (سطر لكل عنصر — تُحسب الدرجة بعددها)"><textarea name="required_elements" rows={3} defaultValue={(key?.required_elements ?? []).join('\n')} className="input" /></Field></>}
      <div className="md:col-span-2"><Field label="كلمات مفتاحية (كل كلمة في سطر)"><textarea name="keywords" rows={3} defaultValue={(key?.keywords ?? []).join('\n')} className="input" /></Field></div>
      <div className="md:col-span-2"><Field label="تفسير الإجابة بعد التسليم"><textarea name="explanation" rows={3} defaultValue={key?.explanation ?? ''} className="input leading-8" /></Field></div>
      <div className="md:col-span-2"><p className="text-sm text-slate-500">إذا كان اختيار مرتبطًا بإجابة طالب سابقة فلن يُسمح بتغيير نصه حفاظًا على سجل المحاولات. يمكنك إضافة اختيارات جديدة ثم حفظها واختيار الإجابة الصحيحة بعد إعادة فتح السؤال.</p><button className="btn">حفظ التعديلات</button></div>
    </form>
  </div>;
}

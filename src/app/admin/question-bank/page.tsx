import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/supabase';
import { requireStaff } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const split = (value: FormDataEntryValue | null) =>
  String(value ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

async function saveBankQuestion(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const s = db();
  const id = String(fd.get('id') ?? '').trim();
  const prompt = String(fd.get('prompt') ?? '').trim();
  const grade = String(fd.get('grade') ?? '').trim();
  const type = String(fd.get('type') ?? 'mcq').trim();
  if (prompt.length < 5 || !grade) redirect('/admin/question-bank?error=' + encodeURIComponent('اكتب الصف ونص السؤال بشكل صحيح.'));
  const points = Number(fd.get('points'));
  const sourceQuote = String(fd.get('source_quote') ?? '').trim();
  const sourceBook = String(fd.get('source_book') ?? '').trim();
  const sourcePage = String(fd.get('source_page') ?? '').trim();
  const sourceVerified = fd.get('source_verified') === 'on';
  const options = split(fd.get('options'));
  const accepted = split(fd.get('accepted_answers'));
  const lessonId = String(fd.get('lesson_id') ?? '').trim() || null;
  const payload: Record<string, any> = {
    grade, subject: 'اللغة العربية', term: String(fd.get('term') ?? '').trim(),
    unit_title: String(fd.get('unit_title') ?? '').trim(),
    lesson_id: lessonId, lesson_title: String(fd.get('lesson_title') ?? '').trim(),
    branch: String(fd.get('branch') ?? '').trim(), type, prompt,
    points: Number.isFinite(points) && points > 0 ? Math.min(20, points) : 1,
    difficulty: ['easy','medium','hard'].includes(String(fd.get('difficulty'))) ? String(fd.get('difficulty')) : 'medium',
    skill: String(fd.get('skill') ?? '').trim(),
    explanation: String(fd.get('explanation') ?? '').trim(),
    grading_mode: ['auto_option','auto_exact','auto_elements','auto_keywords','manual'].includes(String(fd.get('grading_mode'))) ? String(fd.get('grading_mode')) : (type === 'fill_blank' ? 'auto_exact' : ['mcq','true_false'].includes(type) ? 'auto_option' : 'manual'),
    correct_option_position: Math.max(1, Math.min(20, Number(fd.get('correct_option_position')) || 1)),
    accepted_answers: accepted, keywords: split(fd.get('keywords')),
    required_elements: split(fd.get('required_elements')),
    source_book: sourceBook, source_page: sourcePage, source_quote: sourceQuote,
    source_verified: sourceVerified, status: 'draft',
    created_by: user.id,
  };
  if (['mcq','true_false'].includes(type) && options.length < 2) {
    redirect('/admin/question-bank?error=' + encodeURIComponent('أضف اختيارين على الأقل.'));
  }
  if (type === 'fill_blank' && !accepted.length) {
    redirect('/admin/question-bank?error=' + encodeURIComponent('أضف إجابة مقبولة واحدة على الأقل.'));
  }

  let questionId = id;
  let before: any = null;
  if (id) {
    const { data } = await s.from('question_bank').select('*').eq('id', id).maybeSingle();
    if (!data) redirect('/admin/question-bank?error=' + encodeURIComponent('السؤال غير موجود.'));
    before = data;
    delete payload.created_by;
    const { error } = await s.from('question_bank').update(payload).eq('id', id);
    if (error) redirect('/admin/question-bank?error=' + encodeURIComponent(error.message));
  } else {
    const { data, error } = await s.from('question_bank').insert(payload).select('id').single();
    if (error || !data) redirect('/admin/question-bank?error=' + encodeURIComponent(error?.message || 'تعذر حفظ السؤال.'));
    questionId = data.id;
  }

  const { error: optionDeleteError } = await s.from('question_bank_options').delete().eq('question_id', questionId);
  if (optionDeleteError) redirect('/admin/question-bank?error=' + encodeURIComponent(optionDeleteError.message));
  if (options.length) {
    const { error } = await s.from('question_bank_options').insert(options.map((label, i) => ({ question_id: questionId, position: i + 1, label })));
    if (error) redirect('/admin/question-bank?error=' + encodeURIComponent(error.message));
  }
  const { data: after } = await s.from('question_bank').select('*').eq('id', questionId).maybeSingle();
  await s.from('question_bank_revisions').insert({
    question_id: questionId, action: id ? 'update' : 'create', actor: user.id,
    note: id ? 'تعديل السؤال وإعادته إلى المسودة للمراجعة.' : 'إنشاء سؤال جديد.',
    before, after: after ?? payload,
  });
  revalidatePath('/admin/question-bank');
  revalidatePath('/admin/exams');
  redirect('/admin/question-bank?saved=1');
}

async function changeBankStatus(fd: FormData) {
  'use server';
  const { user } = await requireStaff();
  const s = db();
  const id = String(fd.get('id') ?? '').trim();
  const status = String(fd.get('status') ?? '').trim();
  if (!id || !['in_review','approved','rejected','draft'].includes(status)) redirect('/admin/question-bank?error=' + encodeURIComponent('طلب مراجعة غير صالح.'));
  const { data: before } = await s.from('question_bank').select('*').eq('id', id).maybeSingle();
  if (!before) redirect('/admin/question-bank?error=' + encodeURIComponent('السؤال غير موجود.'));
  if (status === 'approved' && (!before.source_verified || !before.source_quote?.trim() || !before.source_book?.trim())) {
    redirect('/admin/question-bank?error=' + encodeURIComponent('لا يمكن اعتماد السؤال قبل توثيق الكتاب والاقتباس الحرفي والتأكيد على مطابقته.'));
  }
  const { error } = await s.from('question_bank').update({
    status, reviewed_by: status === 'approved' ? user.id : null,
    reviewed_at: status === 'approved' ? new Date().toISOString() : null,
  }).eq('id', id);
  if (error) redirect('/admin/question-bank?error=' + encodeURIComponent(error.message));
  const { data: after } = await s.from('question_bank').select('*').eq('id', id).maybeSingle();
  await s.from('question_bank_revisions').insert({
    question_id: id, action: 'status', actor: user.id, note: 'تغيير حالة السؤال إلى ' + status,
    before, after,
  });
  revalidatePath('/admin/question-bank');
  redirect('/admin/question-bank?reviewed=1');
}

export default async function CentralQuestionBank({ searchParams }: { searchParams: { edit?: string; error?: string; saved?: string; reviewed?: string } }) {
  await requireStaff();
  const s = db();
  const [{ data: questions }, { data: lessons }, { data: editing }] = await Promise.all([
    s.from('question_bank').select('id,grade,term,lesson_title,branch,type,prompt,difficulty,status,source_verified,source_book,source_page,source_quote,created_at').order('created_at', { ascending: false }).limit(100),
    s.from('lessons').select('id,title,courses(grade,title)').order('title').limit(600),
    searchParams.edit ? s.from('question_bank').select('*,question_bank_options(position,label)').eq('id', searchParams.edit).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const lessonsList = (lessons ?? []).map((lesson: any) => {
    const course = Array.isArray(lesson.courses) ? lesson.courses[0] : lesson.courses;
    return { id: lesson.id, title: lesson.title, grade: course?.grade ?? '', course: course?.title ?? '' };
  });
  return <div dir="rtl" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-bold text-amber-700">إدارة التعليم</p><h1 className="text-2xl font-extrabold">بنك الأسئلة المركزي</h1>
        <p className="mt-1 text-sm text-slate-600">مسودات الذكاء الاصطناعي والأسئلة اليدوية تمر بالمراجعة قبل اعتمادها.</p></div>
      <Link href="/admin/exams" className="btn-ghost">أداة إنشاء الامتحانات</Link>
    </div>
    {searchParams.error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{searchParams.error}</div>}
    {searchParams.saved === '1' && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">تم حفظ السؤال كمسودة.</div>}
    {searchParams.reviewed === '1' && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">تم تحديث حالة المراجعة.</div>}
    <section className="card space-y-3">
      <h2 className="text-lg font-extrabold">{editing ? 'تعديل سؤال في البنك' : 'إضافة سؤال يدوي'}</h2>
      <form action={saveBankQuestion} className="grid gap-3 md:grid-cols-2">
        <input type="hidden" name="id" value={editing?.id ?? ''} />
        <label className="text-sm font-bold">الصف الدراسي<input name="grade" required defaultValue={editing?.grade ?? ''} placeholder="مثال: الصف الثالث الإعدادي" className="input mt-1" /></label>
        <label className="text-sm font-bold">الترم<input name="term" defaultValue={editing?.term ?? 'الأول'} className="input mt-1" /></label>
        <label className="text-sm font-bold">الدرس<select name="lesson_id" defaultValue={editing?.lesson_id ?? ''} className="input mt-1"><option value="">بدون ربط مباشر</option>{lessonsList.map((l: any) => <option key={l.id} value={l.id}>{l.grade} · {l.course} · {l.title}</option>)}</select></label>
        <label className="text-sm font-bold">عنوان الدرس<input name="lesson_title" defaultValue={editing?.lesson_title ?? ''} className="input mt-1" /></label>
        <label className="text-sm font-bold">الوحدة<input name="unit_title" defaultValue={editing?.unit_title ?? ''} className="input mt-1" /></label>
        <label className="text-sm font-bold">فرع المادة / المهارة<input name="branch" defaultValue={editing?.branch ?? ''} placeholder="نحو، قراءة، نصوص..." className="input mt-1" /></label>
        <label className="text-sm font-bold">نوع السؤال<select name="type" defaultValue={editing?.type ?? 'mcq'} className="input mt-1"><option value="mcq">اختيار من متعدد</option><option value="true_false">صح وخطأ</option><option value="fill_blank">أكمل</option><option value="short_answer">إجابة قصيرة</option></select></label>
        <label className="text-sm font-bold">الصعوبة<select name="difficulty" defaultValue={editing?.difficulty ?? 'medium'} className="input mt-1"><option value="easy">سهل</option><option value="medium">متوسط</option><option value="hard">صعب</option></select></label>
        <label className="text-sm font-bold md:col-span-2">نص السؤال<textarea name="prompt" required rows={3} defaultValue={editing?.prompt ?? ''} className="input mt-1 leading-7" /></label>
        <label className="text-sm font-bold">الدرجة<input name="points" type="number" min="0.5" step="0.5" defaultValue={editing?.points ?? 1} className="input mt-1" /></label>
        <label className="text-sm font-bold">رقم الاختيار الصحيح<input name="correct_option_position" type="number" min="1" defaultValue={editing?.correct_option_position ?? 1} className="input mt-1" /></label>
        <label className="text-sm font-bold md:col-span-2">الاختيارات (اختيار في كل سطر)<textarea name="options" rows={4} defaultValue={(editing?.question_bank_options ?? []).sort((a: any,b: any)=>a.position-b.position).map((x: any)=>x.label).join('\n')} className="input mt-1" /></label>
        <label className="text-sm font-bold md:col-span-2">الإجابات المقبولة (سطر لكل إجابة)<textarea name="accepted_answers" rows={2} defaultValue={(editing?.accepted_answers ?? []).join('\n')} className="input mt-1" /></label>
        <label className="text-sm font-bold">طريقة التصحيح<select name="grading_mode" defaultValue={editing?.grading_mode ?? 'auto_option'} className="input mt-1"><option value="auto_option">اختيار صحيح</option><option value="auto_exact">مطابقة إجابة</option><option value="auto_elements">عناصر إجابة</option><option value="auto_keywords">كلمات مفتاحية</option><option value="manual">مراجعة يدوية</option></select></label>
        <label className="text-sm font-bold">المهارة<input name="skill" defaultValue={editing?.skill ?? ''} className="input mt-1" /></label>
        <label className="text-sm font-bold md:col-span-2">الكلمات المفتاحية<textarea name="keywords" rows={2} defaultValue={(editing?.keywords ?? []).join('\n')} className="input mt-1" /></label>
        <label className="text-sm font-bold md:col-span-2">العناصر المطلوبة<textarea name="required_elements" rows={2} defaultValue={(editing?.required_elements ?? []).join('\n')} className="input mt-1" /></label>
        <label className="text-sm font-bold md:col-span-2">شرح الإجابة<textarea name="explanation" rows={2} defaultValue={editing?.explanation ?? ''} className="input mt-1" /></label>
        <div className="md:col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
          <p className="font-extrabold text-amber-900">توثيق المصدر — شرط أساسي للاعتماد</p>
          <label className="block text-sm font-bold">اسم كتاب الوزارة / المصدر<input name="source_book" required defaultValue={editing?.source_book ?? ''} className="input mt-1" /></label>
          <label className="block text-sm font-bold">رقم الصفحة<input name="source_page" defaultValue={editing?.source_page ?? ''} className="input mt-1" /></label>
          <label className="block text-sm font-bold">اقتباس حرفي من الكتاب<textarea name="source_quote" required rows={3} defaultValue={editing?.source_quote ?? ''} className="input mt-1 leading-7" /></label>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" name="source_verified" defaultChecked={editing?.source_verified ?? false} /> أؤكد أن الاقتباس منقول حرفيًا وتمت مراجعته مقابل الكتاب.</label>
          <p className="text-xs text-amber-800">الحفظ لا يعتمد السؤال تلقائيًا؛ يظل مسودة حتى يراجعه المعلم.</p>
        </div>
        <div className="md:col-span-2 flex flex-wrap gap-2"><button className="btn">حفظ كمسودة</button>{editing && <Link href="/admin/question-bank" className="btn-ghost">إلغاء التعديل</Link>}</div>
      </form>
    </section>
    <section className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">الأسئلة المحفوظة</h2><span className="text-sm text-slate-500">{questions?.length ?? 0} سؤالًا حديثًا</span></div>
      {(questions ?? []).length ? (questions ?? []).map((q: any) => <article key={q.id} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold text-slate-500">{q.grade} · {q.lesson_title || 'درس غير محدد'} · {q.branch || q.type}</span><span className={'rounded-full px-3 py-1 text-xs font-bold ' + (q.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : q.status === 'rejected' ? 'bg-red-100 text-red-800' : q.status === 'in_review' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700')}>{q.status === 'approved' ? 'معتمد' : q.status === 'in_review' ? 'قيد المراجعة' : q.status === 'rejected' ? 'مرفوض' : 'مسودة'}</span></div>
        <p className="font-bold leading-8">{q.prompt}</p>
        <p className="text-xs text-slate-500">المصدر: {q.source_book || 'غير موثق'} {q.source_page ? '— صفحة ' + q.source_page : ''} {q.source_verified ? '— تمت المراجعة' : '— لم تتم مراجعة الاقتباس'}</p>
        {q.source_quote ? <blockquote className="rounded-lg border-r-4 border-amber-400 bg-amber-50 p-3 text-sm leading-7 text-slate-700">«{q.source_quote}»</blockquote> : <p className="text-xs font-bold text-amber-700">لا يوجد اقتباس حرفي موثق بعد.</p>}
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold"><Link href={'/admin/question-bank?edit=' + q.id} className="text-sky-700 underline">تعديل</Link>
          <form action={changeBankStatus}><input type="hidden" name="id" value={q.id}/><input type="hidden" name="status" value="in_review"/><button className="text-amber-700 underline">إرسال للمراجعة</button></form>
          <form action={changeBankStatus}><input type="hidden" name="id" value={q.id}/><input type="hidden" name="status" value="approved"/><button className="text-emerald-700 underline">اعتماد</button></form>
          <form action={changeBankStatus}><input type="hidden" name="id" value={q.id}/><input type="hidden" name="status" value="rejected"/><button className="text-red-700 underline">رفض</button></form>
        </div>
      </article>) : <div className="card text-center text-slate-600">لا توجد أسئلة بعد. أول ما تولّد امتحانًا من أداة الامتحانات، ستظهر مسوداته هنا.</div>}
    </section>
  </div>;
}

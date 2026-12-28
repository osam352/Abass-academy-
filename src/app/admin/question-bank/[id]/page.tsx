import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import QuestionBankForm from '@/components/question-bank-form';
import { deleteBankQuestion, getBankQuestion, inputFromForm, lessonsForPicker, saveBankQuestion, setBankStatus } from '@/lib/question-bank/store';
import { BANK_STATUSES, BANK_TYPES, type BankQuestionInput } from '@/lib/question-bank/types';

export const dynamic = 'force-dynamic';

const ACTION_LABEL: Record<string, string> = {
  create: 'إضافة',
  update: 'تعديل',
  status: 'تغيير حالة',
  import: 'استيراد',
  delete: 'حذف',
};

export default async function BankQuestionPage({ params, searchParams }: { params: { id: string }; searchParams: Record<string, string | string[] | undefined> }) {
  await requireStaff();
  const record = await getBankQuestion(params.id);
  if (!record) notFound();
  const lessons = await lessonsForPicker();
  const message = Array.isArray(searchParams.ok) ? searchParams.ok[0] : searchParams.ok;
  const error = Array.isArray(searchParams.error) ? searchParams.error[0] : searchParams.error;

  async function save(fd: FormData) {
    'use server';
    const { profile } = await requireStaff();
    const input = inputFromForm(fd);
    if (!input.lesson_title && input.lesson_id) {
      input.lesson_title = lessons.find((lesson) => lesson.id === input.lesson_id)?.title ?? '';
    }
    const result = await saveBankQuestion(input, profile?.id ?? null, params.id);
    if (!result.ok) redirect('/admin/question-bank/' + params.id + '?error=' + encodeURIComponent(result.errors.join(' ')));
    redirect('/admin/question-bank/' + params.id + '?ok=' + encodeURIComponent('تم الحفظ.' + (result.warning ? ' ' + result.warning : '')));
  }

  async function changeStatus(fd: FormData) {
    'use server';
    const { profile } = await requireStaff();
    const status = String(fd.get('status') ?? '') as keyof typeof BANK_STATUSES;
    if (!(status in BANK_STATUSES)) redirect('/admin/question-bank/' + params.id + '?error=' + encodeURIComponent('طلب غير صالح.'));
    const result = await setBankStatus(params.id, status, String(fd.get('note') ?? ''), profile?.id ?? null);
    redirect('/admin/question-bank/' + params.id + '?' + (result.ok ? 'ok=' : 'error=') + encodeURIComponent(result.ok ? 'تم تحديث الحالة.' : result.error || 'تعذر التحديث.'));
  }

  async function remove() {
    'use server';
    const { profile } = await requireStaff();
    const result = await deleteBankQuestion(params.id, profile?.id ?? null);
    if (!result.ok) redirect('/admin/question-bank/' + params.id + '?error=' + encodeURIComponent(result.error || 'تعذر الحذف.'));
    redirect('/admin/question-bank?ok=' + encodeURIComponent('تم حذف السؤال.'));
  }

  const values: BankQuestionInput = {
    grade: record.grade,
    subject: record.subject,
    term: record.term,
    unit_title: record.unit_title,
    lesson_id: record.lesson_id,
    lesson_title: record.lesson_title,
    branch: record.branch,
    type: record.type,
    prompt: record.prompt,
    points: Number(record.points),
    difficulty: record.difficulty,
    skill: record.skill,
    status: record.status,
    explanation: record.explanation,
    grading_mode: record.grading_mode,
    correct_option_position: record.correct_option_position,
    accepted_answers: record.accepted_answers ?? [],
    keywords: record.keywords ?? [],
    required_elements: record.required_elements ?? [],
    source_book: record.source_book,
    source_page: record.source_page,
    source_quote: record.source_quote,
    source_verified: record.source_verified,
    options: record.options ?? [],
    review_note: record.review_note,
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-extrabold tracking-wide text-gold">بنك الأسئلة</p>
        <h2 className="text-xl font-extrabold text-navy sm:text-2xl">تعديل ومراجعة السؤال</h2>
        <p className="mt-1 text-sm text-slate-600">
          النوع: {BANK_TYPES[record.type as keyof typeof BANK_TYPES] ?? record.type} · الحالة: {BANK_STATUSES[record.status as keyof typeof BANK_STATUSES] ?? record.status} · آخر تحديث: {String(record.updated_at).slice(0, 16).replace('T', ' ')}
          {record.used_in_exams ? ` · مستخدم في ${record.used_in_exams} امتحان` : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/admin/question-bank" className="text-sm text-sky-700 underline">رجوع للبنك</Link>
          {record.origin === 'import' && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">مستورد من اختبار — محتاج مراجعة</span>}
          {record.source_verified && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">الاقتباس موثّق</span>}
        </div>
      </section>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">{message}</div>}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</div>}

      <section className="card flex flex-wrap items-end gap-2">
        <form action={changeStatus} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="question" value={record.id} />
          <label><span className="label">الحالة</span>
            <select name="status" defaultValue={record.status} className="input">
              {Object.entries(BANK_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-[220px] flex-1"><span className="label">ملاحظة المراجعة</span>
            <input name="note" defaultValue={record.review_note} className="input" />
          </label>
          <button className="btn">حدّث الحالة</button>
        </form>
        <form action={remove}>
          <button className="btn-ghost !border-rose-300 !text-rose-700">حذف السؤال</button>
        </form>
      </section>

      <QuestionBankForm action={save} values={values} lessons={lessons} submitLabel="احفظ التعديلات" questionId={record.id} />

      <section className="card">
        <h3 className="mb-2 text-lg font-extrabold text-navy">سجل التعديلات والاعتماد</h3>
        {record.revisions.length === 0 ? (
          <p className="text-sm text-slate-500">مفيش تعديلات مسجلة بعد.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {record.revisions.map((revision: any) => (
              <li key={revision.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1">
                <span className="font-bold">{ACTION_LABEL[revision.action] ?? revision.action}{revision.note ? ` — ${revision.note}` : ''}</span>
                <span className="text-xs text-slate-500">{String(revision.created_at).slice(0, 16).replace('T', ' ')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import QuestionBankForm from '@/components/question-bank-form';
import { emptyQuestion } from '@/lib/question-bank/rules';
import { inputFromForm, lessonsForPicker, saveBankQuestion } from '@/lib/question-bank/store';

export const dynamic = 'force-dynamic';

export default async function NewBankQuestionPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  await requireStaff();
  const lessons = await lessonsForPicker();
  const error = Array.isArray(searchParams.error) ? searchParams.error[0] : searchParams.error;

  async function create(fd: FormData) {
    'use server';
    const { profile } = await requireStaff();
    const input = inputFromForm(fd);
    if (!input.lesson_title && input.lesson_id) {
      input.lesson_title = lessons.find((lesson) => lesson.id === input.lesson_id)?.title ?? '';
    }
    const result = await saveBankQuestion(input, profile?.id ?? null);
    if (!result.ok) redirect('/admin/question-bank/new?error=' + encodeURIComponent(result.errors.join(' ')));
    redirect('/admin/question-bank?ok=' + encodeURIComponent('تمت إضافة السؤال.' + (result.warning ? ' ' + result.warning : '')));
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-extrabold tracking-wide text-gold">بنك الأسئلة</p>
        <h2 className="text-xl font-extrabold text-navy sm:text-2xl">إضافة سؤال جديد</h2>
        <p className="mt-1 text-sm text-slate-600">السؤال الجديد بيتحفظ كمسودة لحد ما تعتمده. أي سؤال مبني على اقتباس لازم الاقتباس يكون حرفيًا من نص الدرس.</p>
        <Link href="/admin/question-bank" className="mt-2 inline-block text-sm text-sky-700 underline">رجوع للبنك</Link>
      </section>
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</div>}
      <QuestionBankForm action={create} values={emptyQuestion()} lessons={lessons} submitLabel="احفظ السؤال كمسودة" />
    </div>
  );
}

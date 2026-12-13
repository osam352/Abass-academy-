import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, fmt } from '@/components';

export const dynamic = 'force-dynamic';

type Mistake = {
  attempt_id: string;
  question_id: string;
  quiz_id: string;
  quiz_title: string;
  course_title: string;
  grade: string;
  prompt: string;
  topic: string;
  your_answer: string | null;
  correct_answer: string | null;
  explanation: string | null;
  submitted_at: string;
};

export default async function StudentErrorBox() {
  await requireUser();
  const { data, error } = await db().rpc('student_error_box');
  const mistakes = (Array.isArray(data) ? data : []) as Mistake[];

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gold-600">ABASS ACADEMY · تعلّم من أخطائك</p>
          <h1 className="text-3xl font-extrabold text-navy">صندوق الأخطاء</h1>
          <p className="mt-1 text-sm text-navy/70">راجع الأسئلة التي أخطأت فيها، وافهم الإجابة الصحيحة، ثم أعد التدريب.</p>
        </div>
        <Link href="/dashboard" className="btn-ghost">العودة إلى لوحتي</Link>
      </div>

      <section className="card border-gold bg-gold-50">
        <div className="flex items-center gap-3">
          <span className="text-3xl" aria-hidden="true">📦</span>
          <div>
            <div className="font-extrabold">كل خطأ فرصة جديدة للتعلّم</div>
            <p className="text-sm text-navy/75">تُجمع هنا إجاباتك غير الصحيحة من الاختبارات المسلّمة، مع الشرح والإجابة الصحيحة عندما تكون مراجعة الاختبار متاحة.</p>
          </div>
        </div>
      </section>

      {error ? (
        <div className="card border-red-200">تعذر تحميل صندوق الأخطاء حاليًا. حاول مرة أخرى لاحقًا.</div>
      ) : (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <div><span className="text-sm text-navy/70">عدد الأسئلة التي تحتاج إلى مراجعة</span><div className="text-3xl font-extrabold text-gold-600">{mistakes.length}</div></div>
          <span className="rounded-full bg-navy/5 px-3 py-1 text-sm font-bold text-navy">المنهج المصري · اللغة العربية</span>
        </div>
      )}

      {!error && mistakes.length === 0 ? (
        <Empty>لا توجد أخطاء مسجلة حتى الآن. أحسنت! ستظهر هنا الأسئلة التي تحتاج إلى مراجعة بعد تسليم الاختبارات.</Empty>
      ) : (
        <div className="space-y-4">
          {mistakes.map((m, index) => (
            <article key={m.attempt_id + ':' + m.question_id} className="card space-y-3 border-r-4 border-r-gold">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-navy/65">
                <span>{m.grade} · {m.course_title}</span>
                <span>{fmt(m.submitted_at)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-navy/5 px-3 py-1 text-xs font-bold">{m.topic || 'مراجعة عامة'}</span>
                <span className="text-xs text-navy/60">{m.quiz_title}</span>
              </div>
              <h2 className="font-extrabold leading-8">{index + 1}. {m.prompt}</h2>
              <div className="grid gap-2 md:grid-cols-2">
                <div className="rounded-xl bg-red-50 p-3">
                  <div className="text-xs font-bold text-red-700">إجابتك</div>
                  <p className="mt-1 font-semibold">{m.your_answer || 'لم تُسجّل إجابة'}</p>
                </div>
                <div className="rounded-xl bg-green-50 p-3">
                  <div className="text-xs font-bold text-green-700">الإجابة الصحيحة</div>
                  <p className="mt-1 font-semibold">{m.correct_answer || 'راجع شرح المعلم'}</p>
                </div>
              </div>
              {m.explanation && <div className="rounded-xl bg-navy/5 p-3"><div className="text-xs font-bold text-navy">التفسير والتوضيح</div><p className="mt-1 leading-7">{m.explanation}</p></div>}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-3">
                <span className="text-xs text-navy/60">راجع القاعدة ثم جرّب اختبار الدرس مرة أخرى.</span>
                <Link href={`/dashboard/quizzes/${m.quiz_id}`} className="btn-gold">أعد التدريب</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

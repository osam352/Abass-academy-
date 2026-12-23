import { requireStaff } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * لينك تحميل البرنامج — يتغيّر من هنا فقط.
 * يقدر كمان ييجي من متغير بيئة FILE_TOOLS_DOWNLOAD_URL من غير تعديل كود.
 */
const DOWNLOAD_URL = process.env.FILE_TOOLS_DOWNLOAD_URL || '';

const PROGRAM_NAME = 'فايل تونز';
const PROGRAM_TAGLINE = 'برنامج مساعد للمعلم على جهازك.';

export default async function FileToolsPage() {
  await requireStaff();
  const ready = /^https?:\/\//i.test(DOWNLOAD_URL);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
        <h2 className="text-xl font-extrabold text-navy sm:text-2xl">{PROGRAM_NAME}</h2>
        <p className="mt-1 text-sm text-slate-600">{PROGRAM_TAGLINE}</p>
        <p className="mt-1 text-sm text-slate-600">حمّل البرنامج وثبّته على جهازك، واستخدمه جانب المنصة.</p>
        <p className="mt-1 text-xs text-slate-500">صفحة المعلم فقط — لا تظهر للطلاب ولا في أي قائمة لديهم.</p>
      </section>

      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="text-lg font-extrabold text-navy">تحميل البرنامج</h3>
        {ready ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <a href={DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" className="btn-gold">
              حمّل البرنامج
            </a>
            <span className="text-xs text-slate-500">يفتح لينك التحميل في نافذة جديدة.</span>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <button type="button" disabled className="btn-gold opacity-60">
              حمّل البرنامج
            </button>
            <p className="text-sm font-semibold text-amber-800">لينك التحميل لسه ما اتضافش. الزرار هيشتغل أول ما اللينك يوصل.</p>
          </div>
        )}
      </section>
    </div>
  );
}

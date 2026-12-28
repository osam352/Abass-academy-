import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth';
import { GRADES } from '@/lib/ar';
import {
  bankStats,
  importQuizQuestions,
  lessonsForPicker,
  listBank,
  revertTestApprovals,
  setBankStatus,
} from '@/lib/question-bank/store';
import {
  BANK_BRANCHES,
  BANK_DIFFICULTIES,
  BANK_STATUSES,
  BANK_TYPES,
  type BankFilters,
} from '@/lib/question-bank/types';

export const dynamic = 'force-dynamic';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? String(value[0] ?? '') : String(value ?? ''));

function readFilters(params: Record<string, string | string[] | undefined>): BankFilters {
  return {
    q: one(params.q),
    grade: one(params.grade),
    type: one(params.type),
    difficulty: one(params.difficulty),
    status: one(params.status),
    branch: one(params.branch),
    lesson: one(params.lesson),
    doc: one(params.doc),
    used: one(params.used),
  };
}

const statusClass: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  in_review: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
};

export default async function QuestionBankPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  await requireStaff();
  const filters = readFilters(searchParams);
  const [stats, rows, lessons] = await Promise.all([bankStats(), listBank(filters), lessonsForPicker()]);
  const message = one(searchParams.ok);
  const error = one(searchParams.error);

  async function runImport() {
    'use server';
    const { profile } = await requireStaff();
    const result = await importQuizQuestions(profile?.id ?? null);
    revalidatePath('/admin/question-bank');
    const text = result.message || (result.ok ? 'تم الاستيراد.' : 'تعذر الاستيراد.');
    redirect('/admin/question-bank?' + (result.ok ? 'ok=' : 'error=') + encodeURIComponent(text));
  }

  async function revertTest() {
    'use server';
    const { profile } = await requireStaff();
    const result = await revertTestApprovals(profile?.id ?? null);
    revalidatePath('/admin/question-bank');
    redirect('/admin/question-bank?' + (result.ok ? 'ok=' : 'error=') + encodeURIComponent(result.message));
  }

  async function changeStatus(fd: FormData) {
    'use server';
    const { profile } = await requireStaff();
    const id = String(fd.get('question') ?? '');
    const status = String(fd.get('status') ?? '') as keyof typeof BANK_STATUSES;
    if (!id || !(status in BANK_STATUSES)) redirect('/admin/question-bank?error=' + encodeURIComponent('طلب غير صالح.'));
    const result = await setBankStatus(id, status, String(fd.get('note') ?? ''), profile?.id ?? null);
    revalidatePath('/admin/question-bank');
    redirect('/admin/question-bank?' + (result.ok ? 'ok=' : 'error=') + encodeURIComponent(result.ok ? 'تم تحديث حالة السؤال.' : result.error || 'تعذر التحديث.'));
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
        <h2 className="text-xl font-extrabold text-navy sm:text-2xl">بنك الأسئلة</h2>
        <p className="mt-1 text-sm text-slate-600">
          المصدر المركزي للأسئلة: تصنيف كامل، توثيق الاقتباس من كتاب الوزارة، مراجعة واعتماد يدوي قبل أي استخدام في ورقة أو امتحان.
        </p>
        <p className="mt-1 text-xs text-slate-500">صفحة المعلم فقط — الطالب لا يرى البنك ولا مفاتيح الإجابات.</p>
      </section>

      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">{message}</div>}
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</div>}

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['إجمالي الأسئلة', stats.total],
          ['مسودات', stats.byStatus.draft ?? 0],
          ['قيد المراجعة', stats.byStatus.in_review ?? 0],
          ['معتمد', stats.byStatus.approved ?? 0],
          ['مرفوض', stats.byStatus.rejected ?? 0],
          ['موثّق باقتباس', stats.documented],
          ['غير موثّق', stats.undocumented],
          ['عدد الدروس المربوطة', new Set(rows.map((row) => row.lesson_id).filter(Boolean)).size],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
            <p className="text-xs font-bold text-slate-500">{label}</p>
            <p className="text-xl font-extrabold text-navy">{String(value)}</p>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold text-navy">بحث وتصفية</h3>
          <Link href="/admin/question-bank/new" className="btn-gold">إضافة سؤال جديد</Link>
        </div>
        <form className="grid gap-2 sm:grid-cols-4" method="get">
          <label className="sm:col-span-2"><span className="label">بحث في النص أو الدرس أو المهارة أو الاقتباس</span>
            <input name="q" defaultValue={filters.q} className="input" />
          </label>
          <label><span className="label">الصف</span>
            <select name="grade" defaultValue={filters.grade} className="input">
              <option value="">كل الصفوف</option>
              {GRADES.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </label>
          <label><span className="label">الدرس</span>
            <select name="lesson" defaultValue={filters.lesson} className="input">
              <option value="">كل الدروس</option>
              {lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}
            </select>
          </label>
          <label><span className="label">النوع</span>
            <select name="type" defaultValue={filters.type} className="input">
              <option value="">كل الأنواع</option>
              {Object.entries(BANK_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label><span className="label">الصعوبة</span>
            <select name="difficulty" defaultValue={filters.difficulty} className="input">
              <option value="">كل المستويات</option>
              {Object.entries(BANK_DIFFICULTIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label><span className="label">الحالة</span>
            <select name="status" defaultValue={filters.status} className="input">
              <option value="">كل الحالات</option>
              {Object.entries(BANK_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label><span className="label">الفرع</span>
            <select name="branch" defaultValue={filters.branch} className="input">
              <option value="">كل الفروع</option>
              {BANK_BRANCHES.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
            </select>
          </label>
          <label><span className="label">التوثيق</span>
            <select name="doc" defaultValue={filters.doc} className="input">
              <option value="">الكل</option>
              <option value="yes">موثّق</option>
              <option value="no">غير موثّق</option>
            </select>
          </label>
          <label><span className="label">الاستخدام</span>
            <select name="used" defaultValue={filters.used} className="input">
              <option value="">الكل</option>
              <option value="yes">استُخدم في امتحان</option>
              <option value="no">لم يُستخدم</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button className="btn">اعرض</button>
            <Link href="/admin/question-bank" className="btn-ghost">مسح</Link>
          </div>
        </form>
      </section>

      <section className="card space-y-2">
        <h3 className="text-lg font-extrabold text-navy">استيراد أسئلة الاختبارات الحالية</h3>
        <p className="text-sm text-slate-600">
          بينسخ أسئلة الاختبارات الموجودة إلى البنك كمسودات محتاجة مراجعة، ومستوردش أي سؤال بحالة «معتمد». الاستيراد ما بيكررش اللي اتسورد قبل كده.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <form action={runImport}>
            <button className="btn-ghost">استورد الأسئلة كمسودات</button>
          </form>
          {stats.testApproved > 0 && (
            <form action={revertTest}>
              <button className="btn-ghost !border-amber-300 !text-amber-800">اسحب الاعتماد التجريبي ({stats.testApproved})</button>
            </form>
          )}
        </div>
        {stats.testApproved > 0 && (
          <p className="text-xs text-amber-800">
            فيه {stats.testApproved} سؤال معتمد بعلامة «اعتماد تجريبي». الزرار بيرجّعهم مسودات مرة واحدة لو مش عايزهم.
          </p>
        )}
      </section>

      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-navy">الأسئلة ({rows.length})</h3>
          <span className="text-xs text-slate-500">الأحدث تعديلًا الأول</span>
        </div>
        {rows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">مفيش أسئلة مطابقة للتصفية. جرّب تضيف سؤالًا أو تستورد أسئلة الاختبارات.</p>
        ) : (
          <>
          <div className="space-y-2 sm:hidden">
            {rows.map((row) => (
              <article key={row.id} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
                <Link href={'/admin/question-bank/' + row.id} className="block font-bold text-navy underline decoration-navy/30">
                  {String(row.prompt).slice(0, 140)}{String(row.prompt).length > 140 ? '…' : ''}
                </Link>
                <p className="mt-1 text-xs text-slate-600">{row.grade} · {row.lesson_title || 'بدون درس'}</p>
                <div className="mt-2 flex flex-wrap gap-1 text-xs">
                  <span className={'rounded-full px-2 py-0.5 font-bold ' + (statusClass[row.status] ?? 'bg-slate-100')}>{BANK_STATUSES[row.status as keyof typeof BANK_STATUSES] ?? row.status}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5">{BANK_TYPES[row.type as keyof typeof BANK_TYPES] ?? row.type}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5">{BANK_DIFFICULTIES[row.difficulty as keyof typeof BANK_DIFFICULTIES] ?? row.difficulty}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5">{row.source_verified ? 'موثّق' : row.source_quote ? 'اقتباس غير مطابق' : 'غير موثّق'}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Link href={'/admin/question-bank/' + row.id} className="btn-ghost !px-2 !py-1 text-xs">تعديل</Link>
                  {row.status !== 'approved' && (
                    <form action={changeStatus}>
                      <input type="hidden" name="question" value={row.id} />
                      <input type="hidden" name="status" value="approved" />
                      <button className="btn !px-2 !py-1 text-xs">اعتماد</button>
                    </form>
                  )}
                  {row.status !== 'rejected' && (
                    <form action={changeStatus}>
                      <input type="hidden" name="question" value={row.id} />
                      <input type="hidden" name="status" value="rejected" />
                      <button className="btn-ghost !px-2 !py-1 text-xs">رفض</button>
                    </form>
                  )}
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="p-2">السؤال</th>
                  <th className="p-2">الصف / الدرس</th>
                  <th className="p-2">النوع</th>
                  <th className="p-2">الصعوبة</th>
                  <th className="p-2">الحالة</th>
                  <th className="p-2">التوثيق</th>
                  <th className="p-2">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100 align-top">
                    <td className="p-2">
                      <Link href={'/admin/question-bank/' + row.id} className="font-bold text-navy underline decoration-navy/30">
                        {String(row.prompt).slice(0, 110)}{String(row.prompt).length > 110 ? '…' : ''}
                      </Link>
                      <p className="text-xs text-slate-500">{row.branch || 'بدون فرع'} · {row.skill || 'بدون مهارة'}{row.used_in_exams ? ` · مستخدم في ${row.used_in_exams} امتحان` : ''}</p>
                    </td>
                    <td className="p-2 text-xs text-slate-600">{row.grade}<br />{row.lesson_title || '—'}</td>
                    <td className="p-2 text-xs">{BANK_TYPES[row.type as keyof typeof BANK_TYPES] ?? row.type}</td>
                    <td className="p-2 text-xs">{BANK_DIFFICULTIES[row.difficulty as keyof typeof BANK_DIFFICULTIES] ?? row.difficulty}</td>
                    <td className="p-2"><span className={'rounded-full px-2 py-0.5 text-xs font-bold ' + (statusClass[row.status] ?? 'bg-slate-100')}>{BANK_STATUSES[row.status as keyof typeof BANK_STATUSES] ?? row.status}</span></td>
                    <td className="p-2 text-xs">{row.source_verified ? 'موثّق' : row.source_quote ? 'اقتباس غير مطابق' : 'غير موثّق'}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-1">
                        <Link href={'/admin/question-bank/' + row.id} className="btn-ghost !px-2 !py-1 text-xs">تعديل</Link>
                        {row.status !== 'approved' && (
                          <form action={changeStatus}>
                            <input type="hidden" name="question" value={row.id} />
                            <input type="hidden" name="status" value="approved" />
                            <button className="btn !px-2 !py-1 text-xs">اعتماد</button>
                          </form>
                        )}
                        {row.status !== 'rejected' && (
                          <form action={changeStatus}>
                            <input type="hidden" name="question" value={row.id} />
                            <input type="hidden" name="status" value="rejected" />
                            <button className="btn-ghost !px-2 !py-1 text-xs">رفض</button>
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}

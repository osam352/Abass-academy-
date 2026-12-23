import { requireStaff } from '@/lib/auth';
import FileTools from './file-tools';

export const dynamic = 'force-dynamic';

export default async function FileToolsPage() {
  await requireStaff();
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
        <h2 className="text-xl font-extrabold text-navy sm:text-2xl">فايل تونز</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          أدوات ملفات تشتغل على جهازك جوه المتصفح: دمج وتقسيم وضغط PDF، استخراج النص، تحويل الصور إلى PDF والعكس، وأدوات نص سريعة.
        </p>
        <p className="mt-1 text-xs leading-6 text-slate-500">
          صفحة المعلم فقط — مش ظاهرة في أي قائمة للطلاب ولا للمعلمين. الملفات تتعالج على جهازك ومبتترفعش على أي سيرفر.
        </p>
      </section>
      <FileTools />
    </div>
  );
}

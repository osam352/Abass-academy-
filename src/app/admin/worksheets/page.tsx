import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { RKIND } from '@/lib/ar';
import { fmt } from '@/components';

export const dynamic = 'force-dynamic';

const TYPE_LABEL: Record<string, string> = { worksheet: 'ورقة عمل', exam: 'امتحان', revision: 'مراجعة' };

export default async function WorksheetsPage({ searchParams }: { searchParams?: { error?: string; ok?: string } }) {
  await requireStaff();
  const supabase = db();
  const { data: items, error } = await supabase
    .from('resources')
    .select('id,title,description,kind,grade,status,created_at,file_path')
    .in('kind', ['worksheet', 'exam', 'revision'])
    .order('created_at', { ascending: false })
    .limit(60);

  return (
    <div className="space-y-4">
      {searchParams?.error && <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">{searchParams.error}</div>}
      {searchParams?.ok && <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">{searchParams.ok}</div>}

      <section className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold tracking-wide text-gold">ABASS ACADEMY</p>
            <h2 className="text-xl font-extrabold text-navy sm:text-2xl">ورقتي جاهزة</h2>
            <p className="mt-1 text-sm text-slate-600">مولّد أوراق العمل والتدريبات والواجبات والاختبارات من محتوى المنهج، مع نموذج إجابة منفصل للمعلم.</p>
          </div>
          <Link href="/admin/worksheets/new" className="btn-gold">ورقة جديدة</Link>
        </div>
      </section>

      {error && <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">تعذر تحميل الورق: {error.message}</div>}

      {!items?.length ? (
        <div className="rounded-2xl border border-dashed border-navy/20 bg-white p-8 text-center">
          <p className="text-lg font-extrabold text-navy">لا توجد أوراق محفوظة بعد</p>
          <p className="mt-1 text-sm text-slate-600">ابدأ بورقة جديدة: ارفع صفحة من كتاب الوزارة أو الصق نص الدرس، وحدّد عدد الأسئلة والدرجة والزمن.</p>
          <Link href="/admin/worksheets/new" className="btn-gold mt-4 inline-flex">إنشاء أول ورقة</Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-navy/10 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-extrabold text-navy">{item.title}</h3>
                <span className={item.status === 'published' ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800' : 'rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900'}>
                  {item.status === 'published' ? 'منشورة' : 'مسودة'}
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-slate-500">{TYPE_LABEL[String(item.kind)] ?? RKIND[String(item.kind)] ?? item.kind} · {item.grade ?? 'بدون صف'} · {fmt(item.created_at)}</p>
              {item.description && <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/admin/worksheets/${item.id}`} className="btn-ghost text-sm">فتح / تعديل</Link>
                <a href={`/api/worksheets/${item.id}/file?variant=key`} className="btn-ghost text-sm">نموذج الإجابة</a>
                {item.status === 'published' && <Link href={`/dashboard/library/${item.id}`} className="btn-ghost text-sm">نسخة الطالب</Link>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

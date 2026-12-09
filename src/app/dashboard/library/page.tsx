import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty } from '@/components';
import { RKIND } from '@/lib/ar';

export const dynamic = 'force-dynamic';
export default async function Lib() {
  await requireUser();
  const s = db();
  const [{ data, error }, { data: courses }] = await Promise.all([
    s.from('resources').select('id,title,description,kind,grade,course_id,file_path,created_at').eq('status', 'published').order('created_at', { ascending: false }),
    s.from('courses').select('id,title'),
  ]);
  if (error) return <Empty>تعذر تحميل المكتبة الآن. حاول مرة أخرى.</Empty>;
  const courseNames = new Map((courses ?? []).map((c: any) => [c.id, c.title]));
  const items = await Promise.all((data ?? []).map(async (r: any) => {
    if (!r.file_path) return { ...r, url: null };
    const { data: signed, error: signedError } = await s.storage.from('resources').createSignedUrl(r.file_path, 3600);
    return { ...r, url: signedError ? null : signed?.signedUrl ?? null };
  }));
  return (<div className="space-y-4">
    <div className="rounded-2xl border border-gold/40 bg-gradient-to-l from-amber-50 via-white to-sky-50 p-5">
      <div className="text-sm font-bold text-gold-700">ABASS ACADEMY</div>
      <h1 className="mt-1 text-2xl font-extrabold">المكتبة التعليمية</h1>
      <p className="mt-2 text-sm text-navy/70">مذكرات وملخصات وامتحانات وخرائط ذهنية لمساعدتك على التفوق.</p>
    </div>
    {items.length ? <div className="grid gap-3 md:grid-cols-2">{items.map((r: any) => <article key={r.id} className="card flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2"><span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">{RKIND[r.kind] ?? 'مورد تعليمي'}</span>{r.grade && <span className="text-xs text-navy/60">{r.grade}</span>}</div>
      <div><h2 className="text-lg font-extrabold">{r.title}</h2>{r.description && <p className="mt-2 text-sm leading-7 text-navy/70">{r.description}</p>}</div>
      {r.course_id && courseNames.get(r.course_id) && <p className="text-xs text-navy/60">مرتبط بكورس: {courseNames.get(r.course_id)}</p>}
      <div className="mt-auto pt-1">{r.url ? <a href={r.url} className="btn w-full" target="_blank" rel="noopener noreferrer">فتح / تحميل الملف</a> : <span className="block rounded-xl bg-slate-50 px-3 py-2 text-center text-sm text-slate-600">{r.file_path ? 'الملف غير متاح مؤقتًا' : 'محتوى تعليمي – لا يوجد ملف مرفق'}</span>}</div>
    </article>)}</div> : <Empty>لا توجد ملفات منشورة في المكتبة حتى الآن. ستظهر هنا المذكرات والملخصات التي يضيفها المعلم.</Empty>}
  </div>);
}

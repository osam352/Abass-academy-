import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty } from '@/components';
import { RKIND } from '@/lib/ar';

export const dynamic = 'force-dynamic';
export default async function Lib() {
  await requireUser();
  const s = db();
  const { data, error } = await s.from('resources').select('*').eq('status', 'published').order('created_at', { ascending: false });
  const items = await Promise.all((data ?? []).map(async (r: any) => ({ ...r, url: r.file_path ? (await s.storage.from('resources').createSignedUrl(r.file_path, 3600)).data?.signedUrl : null })));
  return (<div className="space-y-3"><h1 className="text-2xl font-extrabold">المكتبة</h1>
    {error ? <div className="card border border-red-300 text-red-700">تعذر تحميل المكتبة حاليًا: {error.message}</div> : null}
    {error ? null : items.length ? items.map((r: any) => <div key={r.id} className="card flex items-center justify-between"><div><b>{r.title}</b><div className="text-sm text-navy/70">{RKIND[r.kind] ?? 'ملف تعليمي'} · {r.grade || 'كل الصفوف'}</div>{r.description ? <p className="text-sm text-navy/70">{r.description}</p> : null}</div>{r.url ? <a href={r.url} className="btn" target="_blank" rel="noopener noreferrer">تحميل</a> : <span className="text-sm">لا ملف</span>}</div>) : <Empty>لا توجد ملفات في المكتبة بعد.</Empty>}</div>);
}

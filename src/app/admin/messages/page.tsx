import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { Empty, fmt } from '@/components';

export const dynamic = 'force-dynamic';
export default async function M() {
  await requireAdmin();
  const { data } = await db().from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100);
  return (<div className="space-y-3"><h1 className="text-2xl font-extrabold">رسائل التواصل</h1>{(data ?? []).length ? data!.map((m: any) => <div key={m.id} className="card"><b>{m.name}</b> · <span dir="ltr">{m.contact}</span> <span className="text-xs">{fmt(m.created_at)}</span><p className="mt-1">{m.message}</p></div>) : <Empty>لا رسائل.</Empty>}</div>);
}

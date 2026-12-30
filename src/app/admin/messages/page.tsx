import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import { Empty, fmt } from '@/components';

async function del(fd: FormData) {
  'use server';
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  const { error } = await db().rpc('admin_delete_contact_message', { target: id });
  revalidatePath('/admin/messages');
  if (error) redirect('/admin/messages?error=' + encodeURIComponent('تعذر حذف الرسالة: ' + error.message));
  redirect('/admin/messages?ok=' + encodeURIComponent('تم حذف الرسالة'));
}

export const dynamic = 'force-dynamic';
export default async function M({ searchParams }: { searchParams: { error?: string; ok?: string } }) {
  await requireAdmin();
  const { data } = await db().from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100);
  return (<div className="space-y-3">
    <h1 className="text-2xl font-extrabold">رسائل التواصل</h1>
    {searchParams.error && <div className="card border border-red-300 text-sm text-red-700">{searchParams.error}</div>}
    {searchParams.ok && <div className="card border border-emerald-300 text-sm text-emerald-800">{searchParams.ok}</div>}
    {(data ?? []).length ? data!.map((m: any) => <div key={m.id} className="card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><b>{m.name}</b> · <span dir="ltr">{m.contact}</span> <span className="text-xs">{fmt(m.created_at)}</span><p className="mt-1">{m.message}</p></div>
        <form action={del}><input type="hidden" name="id" value={m.id} /><button className="btn-ghost text-red-700">حذف الرسالة</button></form>
      </div>
    </div>) : <Empty>لا رسائل.</Empty>}
  </div>);
}

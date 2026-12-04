import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty, fmt } from '@/components';

async function readAll() { 'use server'; await db().from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null); revalidatePath('/dashboard/notifications'); }
export const dynamic = 'force-dynamic';
export default async function N() {
  await requireUser();
  const { data } = await db().from('notifications').select('*').order('created_at', { ascending: false }).limit(50);
  return (<div className="space-y-3"><div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">الإشعارات</h1><form action={readAll}><button className="btn-ghost">تعليم الكل كمقروء</button></form></div>
    {(data ?? []).length ? data!.map((n: any) => <div key={n.id} className={`card ${n.read_at ? '' : 'border-gold'}`}><b>{n.title}</b> <span className="text-xs text-navy/60">{fmt(n.created_at)}</span><p>{n.body}</p>{n.link && <Link href={n.link} className="underline">فتح</Link>}</div>) : <Empty>لا توجد إشعارات.</Empty>}</div>);
}

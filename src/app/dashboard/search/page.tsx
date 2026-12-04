import Link from 'next/link';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { Empty } from '@/components';

const K: Record<string, string> = { course: 'كورس', lesson: 'درس', resource: 'ملف', announcement: 'إعلان', quiz: 'اختبار' };
const href = (r: any) => (r.kind === 'lesson' ? `/dashboard/lessons/${r.id}` : r.kind === 'quiz' ? `/dashboard/quizzes/${r.id}` : r.kind === 'resource' ? '/dashboard/library' : r.kind === 'announcement' ? '/dashboard' : `/dashboard`);
export const dynamic = 'force-dynamic';
export default async function S({ searchParams }: { searchParams: { q?: string } }) {
  await requireUser();
  const term = (searchParams.q ?? '').trim();
  const { data } = term ? await db().rpc('search_content', { term }) : { data: [] };
  return (<div className="space-y-3"><h1 className="text-2xl font-extrabold">بحث</h1>
    <form className="flex gap-2"><input name="q" defaultValue={term} placeholder="ابحث عن درس أو كورس أو ملف" className="input" /><button className="btn">بحث</button></form>
    {term && ((data ?? []).length ? (data as any[]).map((r) => <Link key={r.kind + r.id} href={href(r)} className="card block"><span className="text-xs text-gold-600">{K[r.kind] ?? r.kind}</span><div className="font-bold">{r.title}</div><div className="text-sm text-navy/70">{r.snippet}</div></Link>) : <Empty>لا نتائج.</Empty>)}</div>);
}

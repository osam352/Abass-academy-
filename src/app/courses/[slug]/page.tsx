import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, hasEnv } from '@/lib/supabase';
import { session } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export default async function Course({ params }: { params: { slug: string } }) {
  if (!hasEnv()) notFound();
  const s = db();
  const { data: c } = await s.from('courses').select('*').eq('slug', params.slug).maybeSingle();
  if (!c) notFound();
  const { user } = await session();
  const { data: units } = await s.from('units').select('id,title,position').eq('course_id', c.id).order('position');
  return (<div className="space-y-4">
    <div className="text-sm text-gold-600">{c.grade} · {c.level}</div>
    <h1 className="text-3xl font-extrabold">{c.title}</h1><p className="text-navy/80">{c.description}</p>
    <div className="font-bold">{c.is_free ? 'مجاني' : `${c.price_egp} جنيه`}</div>
    {user ? <Link href={`/dashboard/courses/${c.slug}`} className="btn-gold">ادخل إلى الكورس</Link> : <Link href="/register" className="btn-gold">سجّل للبدء</Link>}
    <h2 className="pt-4 text-xl font-extrabold">محتوى الكورس</h2>
    {(units ?? []).length ? <ul className="card list-disc pr-8">{units!.map((u: any) => <li key={u.id}>{u.title}</li>)}</ul> : <div className="card">لم تتم إضافة وحدات بعد.</div>}
  </div>);
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/supabase';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { Empty } from '@/components';
export const dynamic = 'force-dynamic';
export default async function C({ params }: { params: { slug: string } }) {
  const { profile } = await requireUser();
  const s = db();
  const { data: c } = await s.from('courses').select('id,slug,title,grade,branch,subject').eq('slug', params.slug).maybeSingle();
  if (!c) notFound();
  if (!isStaffProfile(profile) && profile.grade !== c.grade) notFound();
  const { data: lessons } = await s.from('lessons').select('id,title,position').eq('course_id', c.id).eq('status', 'published').order('position');
  return <div dir="rtl" className="space-y-5"><header><p className="text-sm font-bold text-gold-700">{c.grade}</p><h1 className="mt-1 text-3xl font-extrabold">{c.branch || c.title}</h1></header>
    {lessons?.length ? <ol className="space-y-2">{lessons.map((lesson:any)=><li key={lesson.id}><Link href={`/dashboard/lessons/${lesson.id}`} className="card flex items-center justify-between gap-3 font-bold hover:border-gold"><span>📖 {lesson.title}</span><span className="text-xs text-gold-700">فتح الدرس ←</span></Link></li>)}</ol> : <Empty>لا توجد دروس منشورة في هذا الفرع حتى الآن.</Empty>}
    <Link href={`/courses?grade=${encodeURIComponent(c.grade)}`} className="btn">العودة إلى فروع الصف</Link></div>;
}

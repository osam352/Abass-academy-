import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Empty, CourseCard } from '@/components';

export const dynamic = 'force-dynamic';
export default async function Courses({ searchParams }: { searchParams: { grade?: string } }) {
  let q = hasEnv() ? db().from('courses').select('*').eq('status', 'published').order('created_at') : null;
  if (q && searchParams.grade) q = q.eq('grade', searchParams.grade);
  const courses = q ? ((await q).data ?? []) : [];
  return (<><Setup /><h1 className="mb-4 text-3xl font-extrabold">الكورسات</h1>
    <form className="mb-4 flex gap-2"><select name="grade" defaultValue={searchParams.grade ?? ''} className="input max-w-xs"><option value="">كل الصفوف</option>{['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'].map((g) => <option key={g}>{g}</option>)}</select><button className="btn">عرض</button></form>
    {courses.length ? <div className="grid gap-4 md:grid-cols-3">{courses.map((c: any) => <CourseCard key={c.id} c={c} />)}</div> : <Empty>لا توجد كورسات مطابقة.</Empty>}</>);
}

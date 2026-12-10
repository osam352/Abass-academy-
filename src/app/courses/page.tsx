import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Empty, CourseCard } from '@/components';
import { GRADES } from '@/lib/ar';

export const dynamic = 'force-dynamic';
export default async function Courses({ searchParams }: { searchParams: { grade?: string; subject?: string } }) {
  let q = hasEnv() ? db().from('courses').select('*').eq('status', 'published').order('created_at') : null;
  if (q && searchParams.grade) q = q.eq('grade', searchParams.grade);
  if (q && searchParams.subject) q = q.eq('subject', searchParams.subject);
  const courses = q ? ((await q).data ?? []) : [];
  return (
    <div className="space-y-6">
      <Setup />
      <div>
        <p className="text-sm font-bold text-gold-700">اختر صفك الدراسي</p>
        <h1 className="mt-1 text-3xl font-extrabold text-navy">الصفوف والكورسات</h1>
        <p className="mt-2 text-sm text-navy/65">اختر الصف والمادة لعرض الكورسات والدروس المتاحة.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {GRADES.map((grade, index) => (
          <Link key={grade} href={`/courses?grade=${encodeURIComponent(grade)}`} aria-current={searchParams.grade === grade ? 'page' : undefined} className={`card flex min-h-20 items-center gap-3 border transition hover:border-gold hover:shadow-md ${searchParams.grade === grade ? 'border-gold bg-gold/10' : 'border-navy/10'}`}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gold/15 text-sm font-black text-navy">{index + 1}</span>
            <span className="text-sm font-extrabold leading-6 text-navy">{grade}</span>
          </Link>
        ))}
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-extrabold">اختر المادة</h2>
        <div className="flex flex-wrap gap-2">
          <Link href={`/courses${searchParams.grade ? `?grade=${encodeURIComponent(searchParams.grade)}` : ''}`} className={`rounded-xl border px-4 py-2 text-sm font-bold ${!searchParams.subject ? 'border-gold bg-gold/10' : 'border-navy/10'}`}>كل المواد</Link>
          <Link href={`/courses?${searchParams.grade ? `grade=${encodeURIComponent(searchParams.grade)}&` : ''}subject=${encodeURIComponent('اللغة العربية')}`} className={`rounded-xl border px-4 py-2 text-sm font-bold ${searchParams.subject === 'اللغة العربية' ? 'border-gold bg-gold/10' : 'border-navy/10'}`}>اللغة العربية</Link>
          <Link href={`/courses?${searchParams.grade ? `grade=${encodeURIComponent(searchParams.grade)}&` : ''}subject=${encodeURIComponent('الدراسات الاجتماعية')}`} className={`rounded-xl border px-4 py-2 text-sm font-bold ${searchParams.subject === 'الدراسات الاجتماعية' ? 'border-gold bg-gold/10' : 'border-navy/10'}`}>الدراسات الاجتماعية</Link>
        </div>
        <p className="text-xs text-navy/60">الدراسات الاجتماعية متاحة للصفوف الرابع والخامس والسادس الابتدائي.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">{[searchParams.subject, searchParams.grade].filter(Boolean).join(' · ') || 'كل الكورسات'}</h2>
        <Link href="/courses" className="text-sm font-bold text-navy underline decoration-gold decoration-2 underline-offset-4">عرض كل الصفوف</Link>
      </div>
      {courses.length ? <div className="grid gap-4 md:grid-cols-3">{courses.map((c: any) => <CourseCard key={c.id} c={c} />)}</div> : <Empty>لا توجد كورسات منشورة لهذا الاختيار حاليًا. ستظهر الدروس هنا بمجرد نشرها من لوحة الإدارة.</Empty>}
    </div>
  );
}

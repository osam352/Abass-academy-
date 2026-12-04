import Link from 'next/link';
import { db, hasEnv } from '@/lib/supabase';
import { Setup, Empty, CourseCard } from '@/components';

export const dynamic = 'force-dynamic';
export default async function Home() {
  const courses = hasEnv() ? ((await db().from('courses').select('*').eq('status', 'published').order('created_at').limit(6)).data ?? []) : [];
  return (<>
    <Setup />
    <section className="rounded-3xl bg-navy p-10 text-white">
      <span className="rounded-full bg-gold/20 px-3 py-1 text-sm text-gold">التعلم الذي يصنع التفوق</span>
      <h1 className="mt-4 text-4xl font-extrabold leading-tight">ابدأ رحلتك نحو التفوق مع عباس أكاديمي</h1>
      <p className="mt-3 max-w-2xl text-white/80">اللغة العربية للمرحلة الإعدادية: شرح مبسط، دروس مصورة، اختبارات تفاعلية بتصحيح فوري، وتقارير تقدم.</p>
      <div className="mt-6 flex gap-3"><Link href="/register" className="btn-gold">ابدأ التعلم</Link><Link href="/courses" className="btn-ghost border-white/40 text-white">اكتشف الكورسات</Link></div>
    </section>
    <h2 className="mb-4 mt-10 text-2xl font-extrabold">الكورسات</h2>
    {courses.length ? <div className="grid gap-4 md:grid-cols-3">{courses.map((c: any) => <CourseCard key={c.id} c={c} />)}</div> : <Empty>لا توجد كورسات منشورة بعد.</Empty>}
  </>);
}

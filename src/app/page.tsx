import Link from 'next/link';
import { Setup } from '@/components';
import { GRADE_GROUPS } from '@/lib/ar';
import { session } from '@/lib/auth';
export const dynamic = 'force-dynamic';
const features = [
  { icon: '📚', title: 'دروس مبسطة', text: 'شرح منظم خطوة بخطوة لموضوعات اللغة العربية.' },
  { icon: '🎥', title: 'فيديوهات تعليمية', text: 'شاهد الشرح وراجعه في الوقت المناسب.' },
  { icon: '📝', title: 'اختبارات تفاعلية', text: 'تدرب واكتشف مستواك مع تصحيح فوري.' },
  { icon: '📈', title: 'متابعة التقدم', text: 'تابع إنجازك ونتائجك من حسابك.' },
];
export default async function Home() {
  const { user, profile } = await session();
  const isStudent = Boolean(user && profile?.role === 'student');
  const visibleGroups = isStudent ? GRADE_GROUPS.map((group) => ({ ...group, grades: group.grades.filter((grade) => grade === profile?.grade) })).filter((group) => group.grades.length > 0) : GRADE_GROUPS;
  return <div className="space-y-10"><Setup />
    <section className="relative overflow-hidden rounded-[2rem] border border-gold/40 bg-gradient-to-l from-[#0d2856] via-[#17447c] to-[#f4f8ff] text-white shadow-xl"><div className="grid items-center gap-6 p-6 sm:p-9 md:grid-cols-[1.15fr_.85fr] md:p-12">
      <div className="order-2 md:order-1"><span className="inline-flex rounded-full border border-gold/50 bg-gold/15 px-4 py-2 text-sm font-bold text-gold">التعلم الذي يصنع التفوق</span><h1 className="mt-5 text-3xl font-black leading-tight sm:text-4xl md:text-5xl">مرحبًا بك في <span className="text-gold">عباس أكاديمي</span></h1><p className="mt-4 max-w-2xl text-base leading-8 text-white/90 sm:text-lg">رحلتك في اللغة العربية تبدأ من هنا؛ شرح واضح، دروس منظمة، فيديوهات تعليمية، وتدريبات تساعدك على الفهم والتقدم.</p>
        <div className="mt-7 flex flex-wrap gap-3">{user ? <><Link href={profile?.grade ? `/courses?grade=${encodeURIComponent(profile.grade)}` : '/courses'} className="btn-gold min-w-36">دروس صفك</Link><Link href="/dashboard/quizzes" className="inline-flex items-center justify-center rounded-xl border border-white/50 px-5 py-2.5 font-bold text-white transition hover:bg-white/10">قسم الامتحانات</Link></> : <><Link href="/register" className="btn-gold min-w-36">ابدأ التعلم الآن</Link><Link href="/courses" className="inline-flex items-center justify-center rounded-xl border border-white/50 px-5 py-2.5 font-bold text-white transition hover:bg-white/10">تصفح الدروس</Link></>}</div>
        <div className="mt-7 border-t border-white/20 pt-4"><p className="font-extrabold text-white">الأستاذ أسامة عباس</p><p className="mt-1 text-sm text-white/75">معلم خبير لغة عربية</p></div>
      </div><div className="order-1 flex justify-center md:order-2"><div className="relative"><div className="absolute -inset-4 rounded-full bg-gold/20 blur-2xl" /><img src="/brand-logo.jpg" alt="الأستاذ أسامة عباس" className="relative h-52 w-52 rounded-full border-[7px] border-gold object-cover shadow-2xl sm:h-64 sm:w-64 md:h-72 md:w-72" /><div className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-gold/60 bg-white px-5 py-2 text-sm font-extrabold text-navy shadow-lg">ABASS ACADEMY</div></div></div>
    </div></section>
    <section aria-label="مميزات الأكاديمية" className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">{features.map((item) => <div key={item.title} className="card flex min-h-32 h-full items-start gap-3 border-navy/10 transition hover:-translate-y-1 hover:border-gold/70 hover:shadow-md"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold/15 text-2xl">{item.icon}</span><div><h2 className="font-extrabold">{item.title}</h2><p className="mt-1 text-sm leading-6 text-navy/65">{item.text}</p></div></div>)}</section>
    <section aria-labelledby="grades-heading" className="space-y-6"><div><p className="text-sm font-bold text-gold-700">{isStudent ? 'صفك الدراسي' : 'اختر مرحلتك الدراسية'}</p><h2 id="grades-heading" className="mt-1 text-2xl font-black text-navy sm:text-3xl">الصفوف الدراسية</h2><p className="mt-2 text-sm leading-6 text-navy/65">{isStudent ? 'هذا هو صفك المسجل، ومنه تصل إلى دروسك وامتحاناتك.' : 'اختر المرحلة ثم الصف للوصول إلى فروع اللغة العربية.'}</p></div>
      {visibleGroups.length ? visibleGroups.map((group) => <section key={group.label} aria-label={group.label} className="space-y-3"><div className="flex items-center gap-3"><h3 className="text-lg font-black text-navy">{group.label}</h3><span className="h-px flex-1 bg-gold/40" /></div><div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{group.grades.map((grade,index) => <Link key={grade} href={`/courses?grade=${encodeURIComponent(grade)}`} className="card group flex min-h-28 h-full flex-col justify-between gap-3 border border-navy/10 transition hover:-translate-y-1 hover:border-gold hover:shadow-md"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gold/15 font-black text-navy group-hover:bg-gold/30">{index+1}</span><span className="text-sm font-extrabold leading-6 text-navy">{grade}</span></Link>)}</div></section>) : <div className="card">لم يتم تحديد الصف الدراسي في حسابك بعد. تواصل مع الإدارة لتحديث بيانات الحساب.</div>}
    </section>
    {!user && <section className="grid gap-5 rounded-3xl border border-gold/40 bg-gradient-to-br from-[#fff9e8] to-white p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-center"><div><h2 className="text-2xl font-black text-navy">خطوة صغيرة كل يوم تصنع فرقًا كبيرًا</h2><p className="mt-2 max-w-2xl leading-7 text-navy/70">أنشئ حسابك لتصل إلى دروسك واختباراتك وتتابع تقدمك في مكان واحد.</p></div><Link href="/register" className="btn-gold whitespace-nowrap">إنشاء حساب طالب</Link></section>}
  </div>;
}

import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
const groups = [
  { title: 'إدارة التعليم', items: [
    { href: '/admin/courses', label: 'الصفوف والكورسات', hint: 'تنظيم المواد والمراحل' },
    { href: '/admin/questions', label: 'بنك الأسئلة', hint: 'إعداد ومراجعة الأسئلة' },
    { href: '/admin/library', label: 'المكتبة التعليمية', hint: 'الملفات والمصادر' },
  ]},
  { title: 'التواصل والمتابعة', items: [
    { href: '/admin/announcements', label: 'الإعلانات', hint: 'تنبيهات الطلاب' },
    { href: '/admin/messages', label: 'الرسائل', hint: 'متابعة التواصل' },
    { href: '/admin/reports', label: 'تقارير الطلاب', hint: 'النتائج والتقدم الدراسي' },
  ]},
];
export default async function L({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  const isAdmin = profile.role === 'admin';
  return <div dir="rtl" className="mx-auto w-full max-w-7xl space-y-5">
    <header className="rounded-2xl bg-navy p-5 text-white shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold tracking-wide text-gold">ABASS ACADEMY</p><h1 className="mt-1 text-2xl font-extrabold">مركز إدارة الأكاديمية</h1><p className="mt-1 text-sm text-white/75">كل أدوات إدارة المحتوى والطلاب في مكان واحد.</p></div>
        <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm"><span className="text-white/70">نوع الحساب</span><div className="font-bold">{isAdmin ? 'مدير المنصة' : 'معلم'}</div></div>
      </div>
    </header>
    <nav aria-label="قائمة الإدارة" className="grid gap-3 lg:grid-cols-[220px_1fr]">
      <div className="rounded-2xl border border-navy/10 bg-white p-3 shadow-sm">
        <p className="mb-2 px-2 text-xs font-extrabold text-slate-500">القائمة الرئيسية</p>
        <Link href="/admin" className="mb-1 flex items-center justify-between rounded-xl bg-navy px-3 py-3 text-sm font-bold text-white"><span>نظرة عامة</span><span>⌂</span></Link>
        {isAdmin && <Link href="/admin/students" className="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-bold text-navy hover:bg-gold/10"><span>الطلاب والمستخدمون</span><span>›</span></Link>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {groups.map(group => <section key={group.title} className="rounded-2xl border border-navy/10 bg-white p-3 shadow-sm">
          <h2 className="mb-2 px-2 text-xs font-extrabold text-slate-500">{group.title}</h2>
          <div className="grid gap-1">{group.items.filter(item => isAdmin || item.href !== '/admin/reports').map(item => <Link key={item.href} href={item.href} className="rounded-xl px-3 py-2 transition hover:bg-gold/10"><span className="block text-sm font-bold text-navy">{item.label}</span><span className="block text-xs text-slate-500">{item.hint}</span></Link>)}</div>
        </section>)}
      </div>
    </nav>
    <main className="min-w-0">{children}</main>
  </div>;
}
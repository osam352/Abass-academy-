'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const groups = [
  { title: 'إدارة التعليم', items: [
    { href: '/admin/worksheets', label: 'ورقتي جاهزة', hint: 'توليد أوراق العمل والاختبارات' },
    { href: '/admin/courses', label: 'الصفوف والكورسات', hint: 'تنظيم المواد والمراحل' },
    { href: '/admin/question-bank', label: 'بنك الأسئلة', hint: 'المصدر المركزي للأسئلة والمراجعة' },
    { href: '/admin/battle', label: 'معركة الإعراب', hint: 'مسابقة حية في الفصل بكود على السبورة' },
    { href: '/admin/games', label: 'صانع الألعاب', hint: 'مسابقة فرق، تحدي وقت، وعجلة أسئلة من أي مجموعة أسئلة' },
    { href: '/admin/questions', label: 'أسئلة الاختبارات', hint: 'تعديل أسئلة كل اختبار' },
    { href: '/admin/library', label: 'المكتبة التعليمية', hint: 'الملفات والمصادر' },
    { href: '/admin/motion-studio', label: 'استوديو موشن جرافيك', hint: 'تحويل الدروس إلى فيديوهات' },
  ]},
  { title: 'التواصل والمتابعة', items: [
    { href: '/admin/announcements', label: 'الإعلانات', hint: 'تنبيهات الطلاب' },
    { href: '/admin/messages', label: 'الرسائل', hint: 'متابعة التواصل' },
    { href: '/admin/reports', label: 'تقارير الطلاب', hint: 'النتائج والتقدم الدراسي' },
  ]},
];
export default function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const active = (href: string) => href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(href + '/');
  const linkClass = (href: string) => active(href)
    ? 'flex items-center justify-between rounded-xl bg-blue-600 px-3 py-3 text-sm font-extrabold text-white shadow-sm ring-2 ring-blue-200'
    : 'flex items-center justify-between rounded-xl px-3 py-3 text-sm font-bold text-navy transition hover:bg-blue-50 hover:text-blue-700 focus-visible:bg-blue-600 focus-visible:text-white';
  return <nav aria-label="قائمة الإدارة" className="grid gap-3 lg:grid-cols-[220px_1fr]">
    <div className="rounded-2xl border border-navy/10 bg-white p-3 shadow-sm">
      <p className="mb-2 px-2 text-xs font-extrabold text-slate-500">القائمة الرئيسية</p>
      <Link href="/admin" aria-current={active('/admin') ? 'page' : undefined} className={linkClass('/admin')}><span>نظرة عامة</span><span>⌂</span></Link>
      {isAdmin && <Link href="/admin/students" aria-current={active('/admin/students') ? 'page' : undefined} className={linkClass('/admin/students')}><span>الطلاب والمستخدمون</span><span>›</span></Link>}
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      {groups.map(group => <section key={group.title} className="rounded-2xl border border-navy/10 bg-white p-3 shadow-sm">
        <h2 className="mb-2 px-2 text-xs font-extrabold text-slate-500">{group.title}</h2>
        <div className="grid gap-1">{group.items.filter(item => (isAdmin || item.href !== '/admin/reports')).map(item => <Link key={item.href} href={item.href} aria-current={active(item.href) ? 'page' : undefined} className={active(item.href) ? 'rounded-xl bg-blue-600 px-3 py-2 text-white shadow-sm ring-2 ring-blue-200' : 'rounded-xl px-3 py-2 transition hover:bg-blue-50 focus-visible:bg-blue-600 focus-visible:text-white'}>
          <span className={active(item.href) ? 'block text-sm font-bold text-white' : 'block text-sm font-bold text-navy'}>{item.label}</span>
          <span className={active(item.href) ? 'block text-xs text-blue-100' : 'block text-xs text-slate-500'}>{item.hint}</span>
        </Link>)}</div>
      </section>)}
    </div>
  </nav>;
}
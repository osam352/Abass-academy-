import './globals.css';
import localFont from 'next/font/local';
import Link from 'next/link';
import type { Metadata } from 'next';
import { session } from '@/lib/auth';
import SwRegister from '@/sw-register';
import { navFor } from '@/lib/roles';
import MobileNav from '@/components/mobile-nav';

const cairo = localFont({ src: './Cairo.ttf', variable: '--font-cairo', display: 'swap' });
export const viewport = { themeColor: '#0f2347' };
export const metadata: Metadata = { manifest: '/manifest.webmanifest', icons: { icon: '/brand-logo.jpg', apple: '/brand-logo.jpg' }, title: 'ABASS ACADEMY | عباس أكاديمي', description: 'الأستاذ أسامة عباس — معلم خبير لغة عربية. التعلم الذي يصنع التفوق.' };

export const dynamic = 'force-dynamic';

export default async function Root({ children }: { children: React.ReactNode }) {
  const { profile } = await session();
  const nav = navFor(profile);
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body><SwRegister />
        <header className="bg-navy text-white">
          <nav className="mx-auto flex max-w-6xl items-center gap-x-3 px-4 py-2 sm:flex-wrap sm:gap-x-4 sm:gap-y-2 sm:py-3">
            <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3"><img src="/brand-logo.jpg" alt="شعار عباس أكاديمي" className="h-11 w-11 rounded-full border-2 border-gold object-cover shadow-md sm:h-14 sm:w-14" /><span className="leading-tight"><span className="block text-base font-extrabold text-gold sm:text-lg">ABASS ACADEMY</span><span className="hidden text-xs text-white/85 sm:block">الأستاذ أسامة عباس · معلم خبير لغة عربية</span></span></Link>
            <div className="hidden items-center gap-x-4 text-sm sm:flex sm:text-base">
              <Link href="/courses">الكورسات</Link><Link href="/games" className="font-extrabold text-gold">🎮 العب وتعلّم</Link><Link href="/about">عن المنصة</Link><Link href="/faq">الأسئلة الشائعة</Link><Link href="/contact">تواصل معنا</Link>
            </div>
            <span className="hidden flex-1 sm:block" />
            <div className="hidden items-center gap-x-4 text-sm sm:flex sm:text-base">
              {nav.dashboard ? (<>
                <Link href="/dashboard" className="btn-gold">لوحتي</Link>
                {nav.admin && <Link href="/admin" className="btn-ghost border-white/30 text-white">{nav.adminLabel}</Link>}
                <form action="/auth/logout" method="post"><button className="btn-ghost border-white/30 text-white">خروج</button></form>
              </>) : (<><Link href="/login">دخول</Link><Link href="/register" className="btn-gold">حساب جديد</Link></>)}
            </div>
            <MobileNav signedIn={!!nav.dashboard} adminLabel={nav.admin ? nav.adminLabel : undefined} items={[
              { href: '/courses', label: 'الكورسات' },
              { href: '/games', label: '🎮 العب وتعلّم' },
              { href: '/about', label: 'عن المنصة' },
              { href: '/faq', label: 'الأسئلة الشائعة' },
              { href: '/contact', label: 'تواصل معنا' },
              ...(nav.dashboard
                ? [{ href: '/dashboard', label: 'لوحتي', gold: true }]
                : [{ href: '/login', label: 'دخول' }, { href: '/register', label: 'حساب جديد', gold: true }]),
            ]} />
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mt-10 bg-navy py-6 text-center text-sm text-white/80">
          <div className="mb-2 flex items-center justify-center gap-3"><img src="/brand-logo.jpg" alt="" className="h-10 w-10 rounded-full border border-gold object-cover" /><span className="font-bold text-gold">ABASS ACADEMY</span></div><div>الأستاذ أسامة عباس — معلم خبير لغة عربية</div><div className="mt-1">عباس أكاديمي — التعلم الذي يصنع التفوق</div>
          <div className="mt-1"><Link href="/privacy">الخصوصية</Link> · <Link href="/terms">الشروط</Link></div>
        </footer>
      </body>
    </html>
  );
}

import { requireStaff } from '@/lib/auth';
import AdminNav from '@/components/admin-nav';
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
    <AdminNav isAdmin={isAdmin} />
    <main className="min-w-0">{children}</main>
  </div>;
}
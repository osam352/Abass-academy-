import Link from 'next/link';
import { hasEnv } from '@/lib/supabase';
export function Setup() {
  if (hasEnv()) return null;
  return <div className="card mb-6 border-gold bg-gold-50"><b>الموقع يعمل بدون قاعدة بيانات.</b> لم يتم ربط Supabase بعد، لذلك لا توجد كورسات أو حسابات. راجع README لخطوات الربط.</div>;
}
export function Empty({ children }: { children: React.ReactNode }) { return <div className="card text-center text-navy/70">{children}</div>; }
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div><label className="label">{label}</label>{children}</div>; }
export function Err({ sp }: { sp?: { error?: string; ok?: string } }) {
  if (!sp) return null;
  return <>{sp.error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-red-800">{sp.error}</div>}{sp.ok && <div className="mb-4 rounded-xl bg-green-50 p-3 text-green-800">{sp.ok}</div>}</>;
}
export const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ar-EG') : '');

export function CourseCard({ c }: { c: any }) {
  return (<Link href={`/courses/${c.slug}`} className="card block hover:border-gold">
    <div className="text-xs text-gold-600">{c.grade} · {c.subject || 'اللغة العربية'} · {c.level}</div>
    <h3 className="mt-1 text-lg font-extrabold">{c.title}</h3>
    <p className="mt-2 line-clamp-3 text-sm text-navy/70">{c.description}</p>
    <div className="mt-3 text-sm font-bold">{c.is_free ? 'مجاني' : `${c.price_egp} جنيه`}</div>
  </Link>);
}

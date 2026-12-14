import Link from 'next/link';
import { requireUser } from '@/lib/auth';
export default async function L({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (<div><nav className="mb-6 flex flex-wrap gap-2">{[['/dashboard', 'الرئيسية'], ['/dashboard/assistant', 'المساعد الذكي'], ['/dashboard/dictionary', '📖 القاموس'], ['/dashboard/quizzes', '📝 الاختبارات الذكية'], ['/dashboard/progress', 'تقدمي'], ['/dashboard/library', 'المكتبة'], ['/dashboard/notifications', 'الإشعارات'], ['/dashboard/search', 'بحث']].map(([h, t]) => <Link key={h} href={h} className="btn-ghost">{t}</Link>)}</nav>{children}</div>);
}

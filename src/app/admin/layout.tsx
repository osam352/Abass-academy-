import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
export default async function L({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  const items = [['/admin', 'نظرة عامة'], ['/admin/courses', 'الكورسات'], ['/admin/library', 'المكتبة'], ['/admin/questions', 'بنك الأسئلة'], ['/admin/announcements', 'الإعلانات']];
  if (profile.role === 'admin') items.push(['/admin/students', 'الطلاب والمستخدمون'], ['/admin/reports', 'تقارير الطلاب'], ['/admin/messages', 'الرسائل']);
  return (<div><nav className="mb-6 flex flex-wrap gap-2">{items.map(([h, t]) => <Link key={h} href={h} className="btn-ghost">{t}</Link>)}</nav>{children}</div>);
}

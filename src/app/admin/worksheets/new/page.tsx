import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import WorksheetBuilder from '@/components/worksheet-builder';
import { aiConfigured } from '@/lib/worksheets/ai';

export const dynamic = 'force-dynamic';

export default async function NewWorksheetPage() {
  await requireStaff();
  return (
    <div className="space-y-4">
      <Link href="/admin/worksheets" className="text-sm font-bold text-blue-700 underline">→ رجوع لكل الأوراق</Link>
      {/* نفس شرط المسار: الزر بيظهر لو التوليد متاح فعلاً (مفتاح المزوّد موجود والفلاج مش مقفول) */}
      <WorksheetBuilder aiEnabled={aiConfigured()} />
    </div>
  );
}

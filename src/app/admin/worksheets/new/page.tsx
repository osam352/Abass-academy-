import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import WorksheetBuilder from '@/components/worksheet-builder';

export const dynamic = 'force-dynamic';

export default async function NewWorksheetPage() {
  await requireStaff();
  return (
    <div className="space-y-4">
      <Link href="/admin/worksheets" className="text-sm font-bold text-blue-700 underline">→ رجوع لكل الأوراق</Link>
      <WorksheetBuilder aiEnabled={process.env.WORKSHEET_AI_ENABLED === '1'} />
    </div>
  );
}

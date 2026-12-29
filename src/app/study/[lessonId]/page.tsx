import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import StudyPath from '@/components/study-path';

export const dynamic = 'force-dynamic';

export default async function StudyPage({ params }: { params: { lessonId: string } }) {
  await requireUser();
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-3 py-6">
      <Link href="/dashboard" className="text-sm font-bold text-blue-700 underline">→ رجوع للوحة</Link>
      <StudyPath lessonId={params.lessonId} />
    </div>
  );
}

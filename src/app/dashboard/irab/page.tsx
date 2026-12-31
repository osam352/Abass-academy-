import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import IrabClient from './irab-client';

export const dynamic = 'force-dynamic';

export default async function IrabPage() {
  const { profile } = await requireUser();
  const grade = typeof profile?.grade === 'string' ? profile.grade : '';
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-navy px-4 py-5 text-white sm:px-6">
        <p className="text-xs font-bold text-gold">{grade || 'منصة عباس أكاديمي'}</p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">أعرب الجملة</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-blue-100">
          اكتب جملة والمساعد يفكّكها كلمة كلمة: نوع الكلمة، ووظيفتها في الجملة، وإعرابها، وعلامة الإعراب — بشرح بسيط زي ما المدرس بيشرح على السبورة.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Link href="/dashboard/assistant" className="rounded-lg bg-white/10 px-3 py-2 transition hover:bg-white/20">المساعد الذكي</Link>
          <Link href="/dashboard/quizzes" className="rounded-lg bg-white/10 px-3 py-2 transition hover:bg-white/20">الاختبارات</Link>
          <Link href="/dashboard/flashcards" className="rounded-lg bg-white/10 px-3 py-2 transition hover:bg-white/20">🃏 بطاقات عباس</Link>
        </div>
      </div>
      <IrabClient />
    </div>
  );
}

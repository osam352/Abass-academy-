import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import FlashcardsFrame from './flashcards-frame';

export const dynamic = 'force-dynamic';

// تطبيق بطاقات عباس أكاديمي المستقل — بيتعرض جوه المنصة من غير ما الطالب يخرج منها.
const FLASHCARDS_URL = 'https://osama-flashcards.vercel.app';

export default async function FlashcardsPage() {
  const { profile } = await requireUser();
  const grade = typeof profile?.grade === 'string' ? profile.grade : '';
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-navy px-4 py-5 text-white sm:px-6">
        <p className="text-xs font-bold text-gold">{grade || 'منصة عباس أكاديمي'}</p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">بطاقات عباس أكاديمي</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-blue-100">
          بطاقات تعليمية ثلاثية الأبعاد في النحو والإملاء والمفردات. اقلب البطاقة، راجع اللي فات، وزوّد بطاقاتك بنفسك.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <Link href="/dashboard/irab" className="rounded-lg bg-white/10 px-3 py-2 transition hover:bg-white/20">🧩 أعرب الجملة</Link>
          <Link href="/dashboard/assistant" className="rounded-lg bg-white/10 px-3 py-2 transition hover:bg-white/20">المساعد الذكي</Link>
        </div>
      </div>
      <FlashcardsFrame url={FLASHCARDS_URL} />
    </div>
  );
}

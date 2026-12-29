import Link from 'next/link';
import GameJoinForm from './game-join-form';
import { GAME_KINDS } from '@/lib/games/types';

export const dynamic = 'force-dynamic';

export default function GamesEntryPage({ searchParams }: { searchParams?: { code?: string } }) {
  const initialCode = String(searchParams?.code ?? '').trim().toUpperCase();
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="rounded-2xl bg-navy p-5 text-center text-white">
        <p className="text-xs font-bold tracking-wide text-gold">ABASS ACADEMY</p>
        <h1 className="mt-1 text-2xl font-extrabold">🎮 تعلّم باللعب</h1>
        <p className="mt-1 text-sm text-white/80">اكتب الكود اللي على السبورة وادخل اللعبة.</p>
      </div>
      <GameJoinForm initialCode={initialCode} />
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {(['team', 'solo', 'wheel'] as const).map((kind) => (
          <div key={kind} className="rounded-xl border border-navy/10 bg-white p-2">
            <p className="text-lg">{GAME_KINDS[kind].icon}</p>
            <p className="font-bold text-navy/70">{GAME_KINDS[kind].short}</p>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-navy/50">
        عندك سؤال؟ <Link href="/contact" className="underline">كلّم مستر أسامة</Link>
      </p>
    </div>
  );
}

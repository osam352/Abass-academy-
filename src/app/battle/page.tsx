import Link from 'next/link';
import JoinForm from './join-form';

export const dynamic = 'force-dynamic';

export default function BattleJoinPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="rounded-2xl bg-navy p-5 text-center text-white">
        <p className="text-xs font-bold tracking-wide text-gold">ABASS ACADEMY</p>
        <h1 className="mt-1 text-2xl font-extrabold">⚔️ معركة الإعراب</h1>
        <p className="mt-1 text-sm text-white/80">اكتب الكود اللي على السبورة وادخل تنافس فصلّك.</p>
      </div>
      <JoinForm />
      <p className="text-center text-xs text-navy/50">
        عندك سؤال؟ <Link href="/contact" className="underline">كلّم مستر أسامة</Link>
      </p>
    </div>
  );
}

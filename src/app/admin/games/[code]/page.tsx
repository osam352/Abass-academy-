import Link from 'next/link';
import { db } from '@/lib/supabase';
import BattleConsole from '../../battle/[code]/battle-console';
import SoloMonitor from './solo-monitor';
import WheelConsole from './wheel-console';
import { GAME_KINDS, type GameKind } from '@/lib/games/types';

export const dynamic = 'force-dynamic';

export default async function GameConsolePage({ params }: { params: { code: string } }) {
  const code = String(params.code ?? '').toUpperCase();
  const { data } = await db().rpc('game_lookup', { p_code: code });
  const game = data as { kind?: GameKind; title?: string } | null;
  const kind: GameKind = (game?.kind as GameKind) ?? 'team';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wide text-gold">صانع الألعاب</p>
          <h1 className="text-xl font-extrabold">{GAME_KINDS[kind].icon} {game?.title ?? 'لعبة'}</h1>
        </div>
        <div className="flex gap-2">
          <Link href={`/games/${code}/screen`} target="_blank" className="btn-ghost">شاشة الفصل ↗</Link>
          <Link href="/admin/games" className="btn-ghost">لعبة تانية</Link>
        </div>
      </div>

      {kind === 'team' && <BattleConsole code={code} />}
      {kind === 'solo' && <SoloMonitor code={code} />}
      {kind === 'wheel' && <WheelConsole code={code} />}
    </div>
  );
}

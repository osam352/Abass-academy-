import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { gameError } from '@/lib/games/errors';

export const dynamic = 'force-dynamic';

/** حالة اللعبة للاعب: فردي أو فرق. */
export async function GET(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const url = new URL(req.url);
  const room = String(url.searchParams.get('room') ?? '').trim();
  const token = String(url.searchParams.get('token') ?? '').trim();
  const kind = String(url.searchParams.get('kind') ?? '').trim();
  if (!room) return NextResponse.json({ ok: false, error: 'ناقص كود اللعبة.' }, { status: 400 });

  const call = kind === 'solo'
    ? await db().rpc('game_solo_state', { p_code: room, p_token: token })
    : kind === 'wheel'
      ? await db().rpc('game_wheel_state', { p_code: room })
      : await db().rpc('battle_state', { p_code: room, p_token: token });
  if (call.error) return gameError(call.error.message);
  return NextResponse.json({ ok: true, state: call.data }, { headers: { 'Cache-Control': 'no-store' } });
}

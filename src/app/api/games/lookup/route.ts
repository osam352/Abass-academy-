import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { gameError } from '@/lib/games/errors';

export const dynamic = 'force-dynamic';

/** بحث بالكود قبل الدخول: نوع اللعبة وحالتها. */
export async function GET(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const room = String(new URL(req.url).searchParams.get('room') ?? '').trim();
  if (!room) return NextResponse.json({ ok: false, error: 'اكتب كود اللعبة.' }, { status: 400 });
  const { data, error } = await db().rpc('game_lookup', { p_code: room });
  if (error) return gameError(error.message);
  return NextResponse.json({ ok: true, game: data }, { headers: { 'Cache-Control': 'no-store' } });
}

import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { gameError } from '@/lib/games/errors';

export const dynamic = 'force-dynamic';

/** حالة العجلة لشاشة الفصل (بدون توكن). */
export async function GET(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const room = String(new URL(req.url).searchParams.get('room') ?? '').trim();
  if (!room) return NextResponse.json({ ok: false, error: 'ناقص كود اللعبة.' }, { status: 400 });
  const { data, error } = await db().rpc('game_wheel_state', { p_code: room });
  if (error) return gameError(error.message);
  return NextResponse.json({ ok: true, state: data }, { headers: { 'Cache-Control': 'no-store' } });
}

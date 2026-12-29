import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { gameError } from '@/lib/games/errors';

export const dynamic = 'force-dynamic';

/** تلميح للسؤال الحالي في التحدي الفردي. */
export async function POST(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const body = await req.json().catch(() => ({} as any));
  const code = String(body?.code ?? '').trim();
  const token = String(body?.token ?? '').trim();
  if (!code || !token) return NextResponse.json({ ok: false, error: 'ناقص الكود أو التوكن.' }, { status: 400 });
  const { data, error } = await db().rpc('game_solo_hint', { p_code: code, p_token: token });
  if (error) return gameError(error.message);
  return NextResponse.json({ ok: true, hint: data }, { headers: { 'Cache-Control': 'no-store' } });
}

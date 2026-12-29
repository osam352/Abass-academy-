import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { gameError } from '@/lib/games/errors';

export const dynamic = 'force-dynamic';

/** إجابة الطالب في التحدي الفردي: تصحيح + قاعدة وسبب + إعادة السؤال لو غلط. */
export async function POST(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const body = await req.json().catch(() => ({} as any));
  const code = String(body?.code ?? '').trim();
  const token = String(body?.token ?? '').trim();
  const choice = Number(body?.choice ?? 0);
  const hint = Boolean(body?.used_hint);
  if (!code || !token) return NextResponse.json({ ok: false, error: 'ناقص الكود أو التوكن.' }, { status: 400 });
  if (!Number.isInteger(choice) || choice < 1) return NextResponse.json({ ok: false, error: 'اختار إجابة الأول.' }, { status: 400 });

  const { data, error } = await db().rpc('game_solo_answer', { p_code: code, p_token: token, p_choice: choice, p_used_hint: hint });
  if (error) return gameError(error.message);
  return NextResponse.json({ ok: true, result: data });
}

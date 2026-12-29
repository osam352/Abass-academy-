import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** الإجابة: السيرفر هو اللي بيصحح ويحسب النقاط، والوقت بيتحسب بالساعة بتاعة السيرفر. */
export async function POST(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const body = await req.json().catch(() => ({} as any));
  const code = String(body?.code ?? '').trim();
  const token = String(body?.token ?? '').trim();
  const choice = Number(body?.choice ?? 0);
  if (!code || !token) return NextResponse.json({ ok: false, error: 'ناقص الكود أو التوكن.' }, { status: 400 });
  if (!Number.isInteger(choice) || choice < 1) return NextResponse.json({ ok: false, error: 'اختار إجابة الأول.' }, { status: 400 });

  const { data, error } = await db().rpc('battle_answer', { p_code: code, p_token: token, p_choice: choice });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, result: data });
}

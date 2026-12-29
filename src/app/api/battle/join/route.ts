import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** دخول الطالب بالكود: من غير تسجيل دخول، السيرفر بيرجّع توكن بيتحفظ على الموبايل. */
export async function POST(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة على السيرفر ده.' }, { status: 503 });
  const body = await req.json().catch(() => ({} as any));
  const code = String(body?.code ?? '').trim();
  const name = String(body?.name ?? '').trim();
  const team = String(body?.team ?? 'a').toLowerCase() === 'b' ? 'b' : 'a';
  if (!code) return NextResponse.json({ ok: false, error: 'اكتب كود المسابقة اللي على السبورة.' }, { status: 400 });
  if (name.length < 2) return NextResponse.json({ ok: false, error: 'اكتب اسمك (حرفين على الأقل).' }, { status: 400 });

  const { data, error } = await db().rpc('battle_join', { p_code: code, p_name: name, p_team: team });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, player: data });
}

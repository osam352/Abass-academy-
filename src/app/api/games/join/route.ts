import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** دخول الطالب بالكود: فردي بيجهّز طابور الأسئلة، وفرق بيدخل الغرفة. */
export async function POST(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const body = await req.json().catch(() => ({} as any));
  const code = String(body?.code ?? '').trim();
  const name = String(body?.name ?? '').trim();
  const team = String(body?.team ?? 'a').toLowerCase() === 'b' ? 'b' : 'a';
  if (!code) return NextResponse.json({ ok: false, error: 'اكتب كود اللعبة اللي على السبورة.' }, { status: 400 });
  if (name.length < 2) return NextResponse.json({ ok: false, error: 'اكتب اسمك (حرفين على الأقل).' }, { status: 400 });

  const lookup = await db().rpc('game_lookup', { p_code: code });
  if (lookup.error) return NextResponse.json({ ok: false, error: lookup.error.message }, { status: 400 });
  const kind = String((lookup.data as any)?.kind ?? 'team');

  const joined = kind === 'solo'
    ? await db().rpc('game_solo_join', { p_code: code, p_name: name })
    : await db().rpc('battle_join', { p_code: code, p_name: name, p_team: team });
  if (joined.error) return NextResponse.json({ ok: false, error: joined.error.message }, { status: 400 });

  return NextResponse.json({ ok: true, player: joined.data, kind });
}

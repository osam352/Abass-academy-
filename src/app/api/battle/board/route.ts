import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** شاشة الفصل: نفس الحالة بدون توكن لاعب، وبدون إظهار الإجابة قبل الكشف. */
export async function GET(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const url = new URL(req.url);
  const code = String(url.searchParams.get('room') ?? '').trim();
  if (!code) return NextResponse.json({ ok: false, error: 'ناقص كود المسابقة.' }, { status: 400 });

  const { data, error } = await db().rpc('battle_board', { p_code: code });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, state: data }, { headers: { 'Cache-Control': 'no-store' } });
}

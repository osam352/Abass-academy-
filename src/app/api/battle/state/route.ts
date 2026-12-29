import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

/** حالة الطالب: السؤال الحالي، النقاط، ومين جاوب — كلها من السيرفر. */
export async function GET(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة.' }, { status: 503 });
  const url = new URL(req.url);
  const code = String(url.searchParams.get('code') ?? '').trim();
  const token = String(url.searchParams.get('token') ?? '').trim();
  if (!code || !token) return NextResponse.json({ ok: false, error: 'ناقص الكود أو التوكن.' }, { status: 400 });

  const { data, error } = await db().rpc('battle_state', { p_code: code, p_token: token });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, state: data }, { headers: { 'Cache-Control': 'no-store' } });
}

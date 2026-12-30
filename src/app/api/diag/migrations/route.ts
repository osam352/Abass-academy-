import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// تشخيص مؤقت (للمعاينة فقط): بيتحقق من أثر مايجريشنز 0029 و0032 على القاعدة الحقيقية
// من غير وصول مباشر لـPostgres: بينادي نفس الـRPCs بدور anon وبعدين بدور مستخدم مسجّل عادي.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const DIAG_TOKEN = 'abass-diag-0029-0032';

async function call(path: string, body?: unknown, token?: string) {
  const bearer = token || SUPABASE_KEY;
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store'
  });
  const text = await res.text();
  return { status: res.status, body: text.slice(0, 300) };
}


export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get('t') !== DIAG_TOKEN) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const code = url.searchParams.get('code') || 'ZZZZ';

  const out: Record<string, any> = { code, anon: {}, user: {}, session: null };

  out.anon.question_bank_stamp = await call('/rest/v1/rpc/question_bank_stamp', {});
  out.anon.bank_find_similar = await call('/rest/v1/rpc/bank_find_similar', { p_prompt: 'المفعول به', p_limit: 3 });
  out.anon.question_bank_select = await call('/rest/v1/question_bank?select=id&limit=1');
  out.anon.battle_rooms_select = await call('/rest/v1/battle_rooms?select=id&limit=1');
  out.anon.battle_answers_select = await call('/rest/v1/battle_answers?select=room_id&limit=1');
  out.anon.battle_players_select = await call('/rest/v1/battle_players?select=id&limit=1');
  out.anon.battle_board = await call('/rest/v1/rpc/battle_board', { p_code: code });
  out.anon.battle_join_missing = await call('/rest/v1/rpc/battle_join', { p_code: 'ZZZZ', p_name: 'لاعب' });

  // نفس الفحوص لكن بجلسة المستخدم اللي بينادي المسار (طالب عادي = غير موظف).
  const { profile } = await requireUser();
  out.session = { role: profile?.role ?? null };
  const client = db();
  const bank = await client.rpc('bank_find_similar', { p_prompt: 'المفعول به', p_limit: 3 });
  out.user.bank_find_similar = { error: bank.error?.message ?? null, count: Array.isArray(bank.data) ? bank.data.length : null };
  const stamp = await client.rpc('question_bank_stamp');
  out.user.question_bank_stamp = { error: stamp.error?.message ?? null, data: stamp.data ?? null };
  const bankRows = await client.from('question_bank').select('id').limit(1);
  out.user.question_bank_select = { error: bankRows.error?.message ?? null, count: bankRows.data?.length ?? null };

  return NextResponse.json(out);
}

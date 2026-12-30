import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// تشخيص تنفيذ المايجريشنز 0029 و0032 من غير وصول مباشر للقاعدة:
// بننادي نفس الـRPCs مرة بدور anon ومرة بدور الموظف، ونقارن النتيجة بالمتوقع من المايجريشن.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

async function anonRest(path: string, body?: unknown) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store'
  });
  const text = await res.text();
  return { status: res.status, body: text.slice(0, 500) };
}

export async function GET(request: Request) {
  const { profile } = await requireUser();
  if (!isStaffProfile(profile)) return NextResponse.json({ error: 'غير مسموح' }, { status: 403 });

  const code = new URL(request.url).searchParams.get('code') || 'ZZZZ';
  const out: Record<string, unknown> = { code, anon: {}, staff: {} };
  const anon: Record<string, unknown> = {};

  // 0029: الدالتين دالتين تريجر — المفروض الـexecute متسحوب من anon وauthenticated.
  anon.question_bank_stamp = await anonRest('rpc/question_bank_stamp', {});
  // 0029: bank_find_similar لو INVOKER فـRLS بيقفل على anon؛ لو DEFINER هيرجع صفوف.
  anon.bank_find_similar = await anonRest('rpc/bank_find_similar', { p_prompt: 'المفعول به', p_limit: 3 });
  // RLS على جداول البنك والمسابقة من غير تسجيل دخول.
  anon.question_bank_select = await anonRest('question_bank?select=id&limit=1');
  anon.battle_rooms_select = await anonRest('battle_rooms?select=id&limit=1');
  anon.battle_answers_select = await anonRest('battle_answers?select=room_id&limit=1');
  anon.battle_players_select = await anonRest('battle_players?select=id&limit=1');
  // 0032: battle_board متاح لـanon، ولو 0032 متنفذة مش بيرجّع players لغير الموظفين.
  anon.battle_board = await anonRest('rpc/battle_board', { p_code: code });
  anon.battle_join_missing_code = await anonRest('rpc/battle_join', { p_code: 'ZZZZ', p_name: 'لاعب' });

  out.anon = anon;

  const client = db();
  const staff: Record<string, unknown> = {};
  const bank = await client.rpc('bank_find_similar', { p_prompt: 'المفعول به', p_limit: 3 });
  staff.bank_find_similar = { error: bank.error?.message ?? null, count: Array.isArray(bank.data) ? bank.data.length : null, sample: JSON.stringify(bank.data ?? null).slice(0, 200) };
  const stamp = await client.rpc('question_bank_stamp');
  staff.question_bank_stamp = { error: stamp.error?.message ?? null, data: JSON.stringify(stamp.data ?? null).slice(0, 200) };
  const board = await client.rpc('battle_board', { p_code: code });
  staff.battle_board = { error: board.error?.message ?? null, keys: board.data && typeof board.data === 'object' ? Object.keys(board.data as Record<string, unknown>) : null, sample: JSON.stringify(board.data ?? null).slice(0, 400) };
  out.staff = staff;

  return NextResponse.json(out);
}

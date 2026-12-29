import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { session } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';

export const dynamic = 'force-dynamic';

/** أوامر المعلم: فتح غرفة، أو التحكم في الجولات. الصلاحية بتتأكد من الجلسة ومن قاعدة البيانات. */
async function staffOnly() {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة على السيرفر ده.' }, { status: 503 });
  const { profile } = await session();
  if (!isStaffProfile(profile)) return NextResponse.json({ ok: false, error: 'الأمر ده للمعلمين والإدارة فقط.' }, { status: 403 });
  return null;
}

export async function POST(req: Request) {
  const denied = await staffOnly();
  if (denied) return denied;

  const body = await req.json().catch(() => ({} as any));
  const action = String(body?.action ?? '');

  if (action === 'create') {
    const lessonIds: string[] = Array.isArray(body?.lesson_ids) ? body.lesson_ids.map((id: unknown) => String(id)).filter(Boolean) : [];
    const { data, error } = await db().rpc('battle_create', {
      p_lesson_ids: lessonIds,
      p_count: Number(body?.count ?? 10),
      p_seconds: Number(body?.seconds ?? 25),
      p_title: String(body?.title ?? ''),
      p_include_drafts: Boolean(body?.include_drafts),
      p_grade: String(body?.grade ?? ''),
    });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, room: data });
  }

  if (action === 'advance') {
    const code = String(body?.code ?? '').trim();
    const step = String(body?.step ?? '').trim();
    if (!code || !['start', 'reveal', 'next', 'end'].includes(step)) {
      return NextResponse.json({ ok: false, error: 'أمر غير معروف.' }, { status: 400 });
    }
    const { data, error } = await db().rpc('battle_advance', { p_code: code, p_action: step });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, room: data });
  }

  return NextResponse.json({ ok: false, error: 'أمر غير معروف.' }, { status: 400 });
}

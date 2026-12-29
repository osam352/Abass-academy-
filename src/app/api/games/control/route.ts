import { NextResponse } from 'next/server';
import { db, hasEnv } from '@/lib/supabase';
import { session } from '@/lib/auth';
import { isStaffProfile } from '@/lib/roles';

export const dynamic = 'force-dynamic';

/** أوامر المعلم في صانع الألعاب: إنشاء لعبة، لف العجلة، إدارة جولات الفرق. */
export async function POST(req: Request) {
  if (!hasEnv()) return NextResponse.json({ ok: false, error: 'قاعدة البيانات مش مربوطة على السيرفر ده.' }, { status: 503 });
  const { profile } = await session();
  if (!isStaffProfile(profile)) return NextResponse.json({ ok: false, error: 'الأمر ده للمعلمين والإدارة فقط.' }, { status: 403 });

  const body = await req.json().catch(() => ({} as any));
  const action = String(body?.action ?? '');

  if (action === 'create') {
    const kind = String(body?.kind ?? 'team');
    const source = String(body?.source ?? 'bank');
    const lessonIds: string[] = Array.isArray(body?.lesson_ids) ? body.lesson_ids.map((id: unknown) => String(id)).filter(Boolean) : [];
    const seconds = Number(body?.seconds ?? 25);
    const title = String(body?.title ?? '');
    const grade = String(body?.grade ?? '');
    const count = Number(body?.count ?? 10);
    const includeDrafts = Boolean(body?.include_drafts);

    if (source === 'custom') {
      const questions = Array.isArray(body?.questions) ? body.questions : [];
      if (!questions.length) return NextResponse.json({ ok: false, error: 'ضيف سؤال واحد على الأقل.' }, { status: 400 });
      const { data, error } = await db().rpc('game_create', {
        p_kind: kind,
        p_questions: questions,
        p_seconds: seconds,
        p_title: title,
        p_grade: grade,
        p_settings: {},
      });
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, game: data });
    }

    const { data, error } = await db().rpc('game_draw_from_bank', {
      p_kind: kind,
      p_lesson_ids: lessonIds,
      p_count: count,
      p_seconds: seconds,
      p_title: title,
      p_include_drafts: includeDrafts,
      p_grade: grade,
      p_settings: {},
    });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, game: data });
  }

  const code = String(body?.code ?? '').trim();
  if (!code) return NextResponse.json({ ok: false, error: 'ناقص كود اللعبة.' }, { status: 400 });

  if (action === 'spin') {
    const { data, error } = await db().rpc('game_wheel_spin', { p_code: code });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, spin: data });
  }

  if (action === 'reveal-wheel') {
    const { data, error } = await db().rpc('game_wheel_reveal', { p_code: code });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, game: data });
  }

  if (action === 'advance') {
    const step = String(body?.step ?? '');
    if (!['start', 'reveal', 'next', 'end'].includes(step)) {
      return NextResponse.json({ ok: false, error: 'أمر غير معروف.' }, { status: 400 });
    }
    const { data, error } = await db().rpc('battle_advance', { p_code: code, p_action: step });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, game: data });
  }

  if (action === 'review') {
    const { data, error } = await db().rpc('game_team_review', { p_code: code });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, review: data });
  }

  if (action === 'solo-board') {
    const { data, error } = await db().rpc('game_solo_board', { p_code: code });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, board: data });
  }

  return NextResponse.json({ ok: false, error: 'أمر غير معروف.' }, { status: 400 });
}

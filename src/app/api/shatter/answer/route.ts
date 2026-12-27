import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { getLesson } from '@/lib/shatter/packs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** حد بسيط لكل طالب: يمنع أي لوب سريع على السيرفر. */
const hits = new Map<string, { count: number; reset: number }>();
function allowed(userId: string): boolean {
  const now = Date.now();
  const row = hits.get(userId);
  if (!row || row.reset < now) {
    hits.set(userId, { count: 1, reset: now + 60_000 });
    return true;
  }
  row.count += 1;
  return row.count <= 60;
}

/**
 * تصحيح إجابة واحدة. مفتاح الإجابة ما بيخرجش من السيرفر قبل ما الطالب يجاوب،
 * وبيرجع بس مع نتيجة السؤال اللي جاوب عليه.
 */
export async function POST(request: Request) {
  const { user } = await session();
  if (!user) return NextResponse.json({ error: 'سجّل الدخول الأول.' }, { status: 401 });
  if (!allowed(user.id)) return NextResponse.json({ error: 'استنى شوية وجرب تاني.' }, { status: 429 });

  const body = await request.json().catch(() => null);
  const lessonId = String(body?.lesson ?? '');
  const questionId = String(body?.question ?? '');
  const choice = Number(body?.choice);
  const variant = Boolean(body?.variant);

  const lesson = getLesson(lessonId);
  const base = lesson?.questions.find((item) => item.id === questionId);
  if (!lesson || !base) return NextResponse.json({ error: 'السؤال غير موجود.' }, { status: 404 });

  const active = variant && base.reask
    ? { prompt: base.reask.prompt, options: base.reask.options, correct: base.reask.correct, why: base.reask.why }
    : { prompt: base.prompt, options: base.options, correct: base.correct, why: base.why };

  if (!Number.isInteger(choice) || choice < 0 || choice >= active.options.length) {
    return NextResponse.json({ error: 'اختر إجابة.' }, { status: 400 });
  }

  return NextResponse.json({
    correct: choice === active.correct,
    correctIndex: active.correct,
    why: active.why
  });
}

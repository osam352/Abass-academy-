import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { getLesson } from '@/lib/shatter/packs';
import { explainMistake } from '@/lib/shatter/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const hits = new Map<string, { count: number; reset: number }>();
function allowed(userId: string): boolean {
  const now = Date.now();
  const row = hits.get(userId);
  if (!row || row.reset < now) {
    hits.set(userId, { count: 1, reset: now + 60_000 });
    return true;
  }
  row.count += 1;
  return row.count <= 25;
}

/**
 * شرح الغلط بالذكاء الاصطناعي. ما بيشتغلش إلا على إجابة غلط فعلًا،
 * عشان محدش يستخدمه إنه يسأل عن الإجابات من غير ما يجاوب.
 * لو الذكاء الاصطناعي مش متاح، بيرجع الشرح المحفوظ في بنك الأسئلة (source: bank).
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

  const correctIndex = variant && base.reask ? base.reask.correct : base.correct;
  const bankWhy = variant && base.reask ? base.reask.why : base.why;
  if (!Number.isInteger(choice) || choice < 0 || choice >= base.options.length) {
    return NextResponse.json({ error: 'اختر إجابة.' }, { status: 400 });
  }
  if (choice === correctIndex) {
    return NextResponse.json({ error: 'الإجابة دي صح، مفيش حاجة نشرحها.' }, { status: 400 });
  }

  const ai = await explainMistake({ lesson, question: base, chosenIndex: choice, variant });
  return NextResponse.json({ explanation: ai ?? bankWhy, source: ai ? 'ai' : 'bank' });
}

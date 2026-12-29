import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { checkAnswers, type AnswerKey, type CheckResult, type StudyType } from '@/lib/study/path';
import { serverClient } from '@/lib/study/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: any, status = 200) => NextResponse.json(body, { status });

/** تصحيح إجابات مسار المذاكرة على السيرفر — الطالب لا يرى مفاتيح الإجابة قبل الإرسال. */
export async function POST(request: Request, { params }: { params: { lessonId: string } }) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile)) return json({ error: 'حسابك لسه بانتظار التفعيل.' }, 403);

  const lessonId = String(params.lessonId || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return json({ error: 'درس غير صالح.' }, 400);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }
  const answers = (body?.answers ?? {}) as Record<string, string>;
  const ids = Object.keys(answers).filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 200);
  if (!ids.length) return json({ error: 'لا توجد إجابات لتصحيحها.' }, 400);

  const s = db();

  // المسار الأساسي: دالة القاعدة (0035) بتصحح جوه القاعدة وترجّع النتيجة بدون كشف المفاتيح للعميل.
  const rpc = await s.rpc('study_check', { p_lesson: lessonId, p_answers: answers });
  if (!rpc.error && Array.isArray(rpc.data)) {
    const results: CheckResult[] = (rpc.data as any[]).map((row) => ({
      id: String(row.id),
      correct: Boolean(row.correct),
      expected: String(row.expected ?? ''),
      explanation: String(row.explanation ?? ''),
      quote: String(row.quote ?? ''),
    }));
    return json({ results, correct: results.filter((result) => result.correct).length, total: results.length });
  }

  // احتياطي قبل تطبيق 0035: مفتاح الخدمة على السيرفر، أو جلسة المعلم.
  const admin = serverClient() ?? s;
  const { data, error } = await admin
    .from('question_bank')
    .select('id,type,correct_option_position,accepted_answers,explanation,source_quote,options:question_bank_options(position,label)')
    .eq('status', 'approved')
    .eq('lesson_id', lessonId)
    .in('id', ids);
  if (error) return json({ error: 'تعذر تحميل مفاتيح الإجابة: ' + error.message }, 500);

  const keys: AnswerKey[] = (data ?? []).map((row: any) => ({
    id: String(row.id),
    type: (['mcq', 'true_false', 'fill_blank'].includes(String(row.type)) ? row.type : 'mcq') as StudyType,
    correctOptionPosition: row.correct_option_position ?? null,
    options: (Array.isArray(row.options) ? row.options : [])
      .slice()
      .sort((a: any, b: any) => Number(a.position) - Number(b.position))
      .map((option: any) => String(option.label)),
    accepted: Array.isArray(row.accepted_answers) ? row.accepted_answers.map((value: unknown) => String(value ?? '')) : [],
    explanation: String(row.explanation ?? ''),
    quote: String(row.source_quote ?? ''),
  }));

  const results = checkAnswers(keys, answers);
  return json({ results, correct: results.filter((result) => result.correct).length, total: results.length });
}

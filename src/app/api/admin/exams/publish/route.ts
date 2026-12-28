import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const json = (body: any, status = 200) => NextResponse.json(body, { status });

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: 'النشر متاح للمعلمين والإدارة فقط.' }, 403);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const lessonId = String(body?.lessonId ?? '').trim();
  const title = String(body?.title ?? '').trim().slice(0, 160);
  const minutes = Number(body?.minutes);
  const questions = Array.isArray(body?.questions) ? body.questions : [];
  if (!/^[0-9a-f-]{36}$/i.test(lessonId)) return json({ error: 'اختر درسًا صالحًا أولًا.' }, 400);
  if (title.length < 2) return json({ error: 'اكتب عنوان الامتحان.' }, 400);
  if (!questions.length) return json({ error: 'لا توجد أسئلة لنشرها.' }, 400);

  const s = db();
  const { data: lesson, error: lessonError } = await s.from('lessons').select('id,title,course_id').eq('id', lessonId).maybeSingle();
  if (lessonError || !lesson) return json({ error: 'تعذر تحميل الدرس.' }, 404);

  const { data: quiz, error: quizError } = await s
    .from('quizzes')
    .insert({
      course_id: lesson.course_id,
      lesson_id: lesson.id,
      title,
      description: `امتحان مولَّد من درس «${String(lesson.title ?? '').slice(0, 120)}» — أداة الامتحانات.`,
      time_limit_minutes: Number.isFinite(minutes) && minutes >= 1 ? Math.min(300, Math.round(minutes)) : 45,
      review_allowed: true,
      shuffle_questions: false,
      questions_per_attempt: questions.length,
      status: 'draft',
    })
    .select('id')
    .single();
  if (quizError || !quiz) return json({ error: quizError?.message || 'تعذر إنشاء الاختبار.' }, 500);

  let position = 0;
  for (const q of questions) {
    position += 1;
    const type = ['mcq', 'true_false', 'fill_blank'].includes(String(q?.type)) ? String(q.type) : 'mcq';
    const prompt = String(q?.prompt ?? '').trim();
    if (prompt.length < 2) continue;
    const points = Number(q?.points);
    const { data: inserted, error: qError } = await s
      .from('questions')
      .insert({
        quiz_id: quiz.id,
        type,
        prompt: prompt.slice(0, 800),
        topic: String(q?.skill ?? 'عام').slice(0, 60) || 'عام',
        points: Number.isFinite(points) && points > 0 ? Math.min(10, points) : 2,
        position,
      })
      .select('id')
      .single();
    if (qError || !inserted) {
      await s.from('quizzes').delete().eq('id', quiz.id);
      return json({ error: qError?.message || 'تعذر إضافة الأسئلة.' }, 500);
    }

    let correctOptionId: string | null = null;
    if (type === 'mcq' || type === 'true_false') {
      const labels = type === 'true_false' ? ['صح', 'خطأ'] : (Array.isArray(q?.options) ? q.options.map((o: unknown) => String(o ?? '').trim()).filter(Boolean) : []);
      if (labels.length < 2) {
        await s.from('quizzes').delete().eq('id', quiz.id);
        return json({ error: `السؤال رقم ${position} بلا خيارات كافية.` }, 400);
      }
      const { data: opts, error: oError } = await s
        .from('question_options')
        .insert(labels.map((label: string, i: number) => ({ question_id: inserted.id, label: label.slice(0, 300), position: i + 1 })))
        .select('id,label');
      if (oError || !opts) {
        await s.from('quizzes').delete().eq('id', quiz.id);
        return json({ error: oError?.message || 'تعذر إضافة الخيارات.' }, 500);
      }
      const wanted = type === 'true_false' ? (Number(q?.correct_option_position) === 2 ? 'خطأ' : 'صح') : String(q?.options?.[Number(q?.correct_option_position) - 1] ?? '').trim();
      correctOptionId = (opts as any[]).find((o) => String(o.label).trim() === wanted)?.id ?? (opts as any[])[0]?.id ?? null;
    }

    const accepted = type === 'fill_blank' && Array.isArray(q?.accepted_answers)
      ? q.accepted_answers.map((a: unknown) => String(a ?? '').trim()).filter(Boolean).slice(0, 8)
      : [];
    const { error: kError } = await s.from('question_keys').insert({
      question_id: inserted.id,
      correct_option_id: correctOptionId,
      accepted_answers: accepted,
      keywords: [],
      explanation: String(q?.explanation ?? '').slice(0, 600),
      grading_mode: type === 'fill_blank' ? 'auto_exact' : 'auto_option',
    });
    if (kError) {
      await s.from('quizzes').delete().eq('id', quiz.id);
      return json({ error: kError.message || 'تعذر حفظ مفتاح الإجابة.' }, 500);
    }

    // لقطة ثابتة لا تتغير عند تعديل البنك لاحقًا؛ جدولها محمي بسياسات RLS للموظفين.
    const { error: snapshotError } = await s.from('quiz_question_snapshots').insert({
      quiz_id: quiz.id,
      question_id: inserted.id,
      bank_question_id: typeof q?.bank_question_id === 'string' ? q.bank_question_id : null,
      position,
      content: {
        type, prompt: prompt.slice(0, 800),
        options: type === 'fill_blank' ? [] : (type === 'true_false' ? ['صح','خطأ'] : (Array.isArray(q?.options) ? q.options : [])),
        correct_option_position: q?.correct_option_position ?? null,
        accepted_answers: accepted,
        points: Number.isFinite(points) && points > 0 ? Math.min(10, points) : 2,
        explanation: String(q?.explanation ?? '').slice(0, 600),
        skill: String(q?.skill ?? 'عام').slice(0, 60),
      },
    });
    if (snapshotError) {
      await s.from('quizzes').delete().eq('id', quiz.id);
      return json({ error: 'تعذر حفظ النسخة الثابتة للسؤال؛ أُلغي إنشاء الاختبار لحماية سلامة البيانات.' }, 500);
    }
  }

  return json({ ok: true, quizId: quiz.id, lessonId: lesson.id, count: position });
}

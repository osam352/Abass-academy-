import { NextResponse } from 'next/server';
import { session } from '@/lib/auth';
import { isActive, isStaffProfile } from '@/lib/roles';
import { db } from '@/lib/supabase';
import { defaultMeta, defaultSettings, type QuestionKind, type Worksheet, type WorksheetQuestion, type WorksheetSettings } from '@/lib/worksheets/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const json = (body: any, status = 200) => NextResponse.json(body, { status });

/** نوع السؤال في البنك ← نوعه في ورقة العمل. */
const BANK_TO_KIND: Record<string, QuestionKind> = {
  mcq: 'mcq',
  true_false: 'true_false',
  fill_blank: 'fill_blank',
  short_answer: 'short_answer',
  explain: 'explain',
  extract: 'short_answer',
  comprehension: 'short_answer',
  grammar: 'application',
  essay: 'essay',
};

const kindsToBankTypes = (kinds: QuestionKind[]) => {
  const wanted = new Set(kinds);
  return Object.entries(BANK_TO_KIND)
    .filter(([, kind]) => wanted.has(kind))
    .map(([type]) => type);
};

export async function POST(request: Request) {
  const { user, profile } = await session();
  if (!user || !profile) return json({ error: 'يجب تسجيل الدخول أولًا.' }, 401);
  if (!isActive(profile) || !isStaffProfile(profile)) return json({ error: 'البنك متاح للمعلمين والإدارة فقط.' }, 403);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'طلب غير صالح.' }, 400);
  }

  const meta = { ...defaultMeta(), ...(body?.meta ?? {}) };
  const settings: WorksheetSettings = { ...defaultSettings(), ...(body?.settings ?? {}) };
  const grade = String(meta.grade ?? '').trim();
  if (!grade) return json({ error: 'اختر الصف أولًا.' }, 400);

  const count = Math.max(1, Math.min(40, Math.round(Number(settings.count) || 10)));
  const bankTypes = kindsToBankTypes(Array.isArray(settings.kinds) && settings.kinds.length ? settings.kinds : defaultSettings().kinds);
  if (!bankTypes.length) return json({ error: 'اختر نوع سؤال واحدًا على الأقل.' }, 400);

  const s = db();
  const lesson = String(meta.lesson ?? '').trim();
  const branch = String(meta.branch ?? '').trim();

  // الفرع اختياري: كتير من أسئلة البنك مش متسجل عليها فرع، فلو التصفية بالفرع رجّعت صفر
  // بنجيب من غير فرع بدل ما نقول للمعلم «مفيش أسئلة» وهو عنده أسئلة معتمدة.
  const fetchRows = async (withBranch: boolean) => {
    let query = s
      .from('question_bank')
      .select('id,type,prompt,points,difficulty,skill,branch,options:question_bank_options(position,label),correct_option_position,accepted_answers,explanation,source_quote,source_page,source_verified,lesson_title')
      .eq('status', 'approved')
      .eq('grade', grade)
      .in('type', bankTypes)
      .limit(400);
    if (settings.difficulty && settings.difficulty !== 'mixed') query = query.eq('difficulty', settings.difficulty);
    if (lesson) query = query.ilike('lesson_title', `%${lesson.replace(/[%,()]/g, ' ').trim()}%`);
    if (withBranch && branch) query = query.eq('branch', branch);
    return query;
  };

  let { data, error } = await fetchRows(true);
  if (error) return json({ error: 'تعذر قراءة بنك الأسئلة: ' + error.message }, 500);
  let branchFallback = false;
  if (branch && ((data ?? []) as any[]).length === 0) {
    const retry = await fetchRows(false);
    if (retry.error) return json({ error: 'تعذر قراءة بنك الأسئلة: ' + retry.error.message }, 500);
    data = retry.data;
    branchFallback = true;
  }

  const rows = (data ?? []) as any[];
  const selected = rows.slice(0, count);

  const questions: WorksheetQuestion[] = selected.map((row) => {
    const options = (Array.isArray(row.options) ? row.options : [])
      .slice()
      .sort((a: any, b: any) => Number(a.position) - Number(b.position))
      .map((option: any) => String(option.label));
    const correct = Number(row.correct_option_position);
    const answer = options.length && correct >= 1 ? options[correct - 1] ?? '' : String((row.accepted_answers ?? [])[0] ?? '');
    return {
      id: `bank-${row.id}`,
      kind: BANK_TO_KIND[String(row.type)] ?? 'short_answer',
      prompt: String(row.prompt),
      options,
      answer,
      accepted: (row.accepted_answers ?? []) as string[],
      explanation: String(row.explanation ?? ''),
      marks: Number(row.points) || 1,
      difficulty: row.difficulty === 'easy' || row.difficulty === 'hard' ? row.difficulty : 'medium',
      topic: String(row.skill || row.branch || row.lesson_title || 'عام').slice(0, 80),
      sourceQuote: String(row.source_quote ?? ''),
      sourceLocation: String(row.source_page ?? ''),
      verification: row.source_verified ? 'verified' : 'unverified',
      verificationNote: row.source_verified ? 'الاقتباس موثّق في نص الدرس' : 'السؤال معتمد من المعلم، والاقتباس غير موثّق آليًا',
      answerLines: 0,
    };
  });

  const totalMarks = questions.reduce((sum, question) => sum + (Number(question.marks) || 0), 0);
  const notes: string[] = [];
  if (branchFallback) {
    notes.push(`مفيش أسئلة معتمدة بالفرع «${branch}»، فالورقة دي جابت من كل فروع الصف.`);
  }
  if (!questions.length) {
    return json({ error: 'مفيش أسئلة معتمدة مطابقة للاختيارات دي في البنك. راجع الصف والدرس والفرع والصعوبة، أو اعتمد أسئلة من البنك الأول.' }, 404);
  }
  if (questions.length < count) {
    notes.push(`المتاح المعتمد ${questions.length} سؤال من ${count} مطلوبين. اعتمد أسئلة أكتر من البنك أو وسّع التصفية.`);
  }

  const worksheet: Worksheet = {
    meta: { ...meta, lesson: meta.lesson || String(selected[0]?.lesson_title ?? '') },
    settings: { ...settings, count: questions.length, totalMarks: totalMarks || settings.totalMarks },
    questions,
    source: {
      mode: 'bank',
      excerpt: 'أسئلة معتمدة من بنك الأسئلة المركزي',
      files: [],
      pages: 0,
      chars: 0,
    },
    generatedAt: new Date().toISOString(),
    model: 'question-bank',
    notes,
  };

  return json({ ok: true, worksheet, available: rows.length });
}

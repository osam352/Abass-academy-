/** الوصول لبيانات بنك الأسئلة (سيرفر فقط — RLS تمنع غير المعلمين). */

import { db } from '@/lib/supabase';
import { quoteGrounded } from '@/lib/worksheets/verify';
import {
  isSamePrompt,
  parseLines,
  statusAfterEdit,
  validateBankQuestion,
  wordOverlap,
} from './rules';
import {
  QUIZ_TYPE_TO_BANK,
  TYPES_WITH_OPTIONS,
  type BankFilters,
  type BankQuestionInput,
  type BankStatus,
} from './types';

/** العلامة اللي بتتكتب على أي اعتماد تجريبي، والزرار بيرجع كل اللي عليها لمسودة. */
export const TEST_NOTE = 'اعتماد تجريبي';

/** سحب كل الاعتمادات التجريبية بضغطة: ترجع مسودات وتتسجل في سجل التعديلات. */
export async function revertTestApprovals(actorId: string | null) {
  const s = db();
  const { data } = await s.from('question_bank').select('id,prompt').eq('status', 'approved').ilike('review_note', `%${TEST_NOTE}%`);
  const rows = (data ?? []) as any[];
  if (!rows.length) return { ok: true, count: 0, message: 'مفيش اعتمادات تجريبية.' };
  const ids = rows.map((row) => row.id);
  const { error } = await s.from('question_bank').update({ status: 'draft', review_note: 'اتسحب الاعتماد التجريبي — راجع السؤال واعتمده بنفسك' }).in('id', ids);
  if (error) return { ok: false, count: 0, message: error.message };
  await s.from('question_bank_revisions').insert(
    ids.map((id) => ({ question_id: id, action: 'status' as const, actor: actorId, note: 'سحب الاعتماد التجريبي', before: { status: 'approved' }, after: { status: 'draft' } })),
  );
  return { ok: true, count: ids.length, message: `اتسحب اعتماد ${ids.length} سؤال ورجعوا مسودات.` };
}

const selectRow = 'id,grade,subject,term,unit_title,lesson_id,lesson_title,branch,type,prompt,points,difficulty,skill,status,explanation,grading_mode,correct_option_position,accepted_answers,keywords,required_elements,source_book,source_page,source_quote,source_verified,fingerprint,origin,origin_ref,created_at,updated_at,reviewed_at,review_note';


/** قراءة كل الصفوف على صفحات (PostgREST بيرجّع ١٠٠٠ صف كحد أقصى للطلب الواحد). */
async function readAll(table: string, select: string, order = 'position') {
  const s = db();
  const out: any[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await s.from(table).select(select).order(order).range(offset, offset + 999);
    if (error) break;
    const list = (data ?? []) as any[];
    out.push(...list);
    if (list.length < 1000) break;
  }
  return out;
}

export type LessonOption = { id: string; title: string; grade: string; unit: string };

export async function lessonsForPicker(): Promise<LessonOption[]> {
  const s = db();
  const { data } = await s
    .from('lessons')
    .select('id,title,position,courses(title,grade),units(title)')
    .order('title');
  return (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title,
    grade: String((Array.isArray(row.courses) ? row.courses[0] : row.courses)?.grade ?? ''),
    unit: String((Array.isArray(row.units) ? row.units[0] : row.units)?.title ?? ''),
  }));
}

async function optionsFor(questionIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (!questionIds.length) return map;
  const s = db();
  const { data } = await s
    .from('question_bank_options')
    .select('question_id,position,label')
    .in('question_id', questionIds)
    .order('position');
  for (const row of data ?? []) {
    const list = map.get(row.question_id) ?? [];
    list.push(row.label);
    map.set(row.question_id, list);
  }
  return map;
}

async function usageCounts(questionIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!questionIds.length) return map;
  const s = db();
  const { data } = await s.from('quiz_question_snapshots').select('bank_question_id').in('bank_question_id', questionIds);
  for (const row of data ?? []) {
    const key = String(row.bank_question_id ?? '');
    if (!key) continue;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

export type BankListRow = Record<string, any> & { options: string[]; used_in_exams: number };

export async function listBank(filters: BankFilters, limit = 200): Promise<BankListRow[]> {
  const s = db();
  let query = s.from('question_bank').select(selectRow).order('updated_at', { ascending: false }).limit(limit);
  if (filters.grade) query = query.eq('grade', filters.grade);
  if (filters.type) query = query.eq('type', filters.type);
  if (filters.difficulty) query = query.eq('difficulty', filters.difficulty);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.branch) query = query.eq('branch', filters.branch);
  if (filters.lesson) query = query.eq('lesson_id', filters.lesson);
  if (filters.doc === 'yes') query = query.eq('source_verified', true);
  if (filters.doc === 'no') query = query.eq('source_verified', false);
  if (filters.q) {
    const term = filters.q.replace(/[%,()]/g, ' ').trim();
    if (term) query = query.or(`prompt.ilike.%${term}%,lesson_title.ilike.%${term}%,skill.ilike.%${term}%,source_quote.ilike.%${term}%`);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as any[];
  const options = await optionsFor(rows.map((row) => row.id));
  const usage = await usageCounts(rows.map((row) => row.id));
  const withOptions = rows.map((row) => ({
    ...row,
    options: options.get(row.id) ?? [],
    used_in_exams: usage.get(row.id) ?? 0,
  }));
  return filters.used === 'yes' ? withOptions.filter((row) => row.used_in_exams > 0) : filters.used === 'no' ? withOptions.filter((row) => row.used_in_exams === 0) : withOptions;
}

export async function getBankQuestion(id: string) {
  const s = db();
  const { data, error } = await s.from('question_bank').select(selectRow).eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const options = await optionsFor([id]);
  const { data: revisions } = await s
    .from('question_bank_revisions')
    .select('id,action,note,created_at,actor')
    .eq('question_id', id)
    .order('created_at', { ascending: false })
    .limit(30);
  return { ...(data as any), options: options.get(id) ?? [], revisions: revisions ?? [] };
}

export async function bankStats() {
  const s = db();
  const { data } = await s.from('question_bank').select('status,type,difficulty,source_verified,lesson_id,review_note');
  const rows = (data ?? []) as any[];
  const byStatus: Record<string, number> = { draft: 0, in_review: 0, approved: 0, rejected: 0 };
  const byType: Record<string, number> = {};
  let documented = 0;
  for (const row of rows) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
    byType[row.type] = (byType[row.type] ?? 0) + 1;
    if (row.source_verified) documented += 1;
  }
  const testApproved = rows.filter((row) => row.status === 'approved' && String(row.review_note ?? '').includes(TEST_NOTE)).length;
  return { total: rows.length, byStatus, byType, documented, undocumented: rows.length - documented, testApproved };
}

/** أقرب الأسئلة تشابهًا — يُستخدم لمنع التكرار وقت الحفظ. */
export async function similarQuestions(prompt: string, excludeId?: string) {
  const s = db();
  const { data } = await s.rpc('bank_find_similar', { p_prompt: prompt, p_limit: 5 });
  const list = (data ?? []) as any[];
  return list
    .filter((row) => row.id !== excludeId)
    .map((row) => ({ id: row.id as string, prompt: row.prompt as string, lesson_title: row.lesson_title as string, status: row.status as string, score: Number(row.score) }));
}

export type SaveResult = { ok: boolean; errors: string[]; id?: string; warning?: string };

/**
 * حفظ سؤال (إنشاء أو تعديل): تحقق، منع تكرار، توثيق الاقتباس من نص الدرس،
 * ثم كتابة السؤال والاختيارات وسطر في سجل التعديلات.
 */
export async function saveBankQuestion(input: BankQuestionInput, actorId: string | null, id?: string): Promise<SaveResult> {
  const errors = validateBankQuestion(input);
  if (errors.length) return { ok: false, errors };

  const s = db();
  const existing = id ? (await s.from('question_bank').select('id,status,prompt,lesson_id').eq('id', id).maybeSingle()).data as any : null;
  if (id && !existing) return { ok: false, errors: ['السؤال غير موجود.'] };

  const similar = await similarQuestions(input.prompt, id);
  const blocking = similar.find((row) => row.score >= 0.9 || isSamePrompt(row.prompt, input.prompt));
  if (blocking) {
    return { ok: false, errors: [`يوجد سؤال مطابق أو شبه مطابق في البنك: «${blocking.prompt.slice(0, 90)}». عدّل الصياغة أو استخدم السؤال الموجود.`] };
  }
  const warning = similar.find((row) => row.score >= 0.7)
    ? `تنبيه: فيه سؤال قريب في الصياغة (تشابه ${Math.round((similar[0]?.score ?? 0) * 100)}%). راجعه قبل الاعتماد.`
    : undefined;

  let sourceVerified = false;
  const quote = input.source_quote.trim();
  if (quote && input.lesson_id) {
    const { data: lesson } = await s.from('lessons').select('body,rule_text').eq('id', input.lesson_id).maybeSingle();
    const source = [String((lesson as any)?.body ?? ''), String((lesson as any)?.rule_text ?? '')].join('\n\n');
    sourceVerified = source ? quoteGrounded(quote, source) : false;
  }

  const status = id ? statusAfterEdit(input.status) : input.status;
  const options = TYPES_WITH_OPTIONS.includes(input.type) ? input.options.map((option) => option.trim()).filter(Boolean) : [];
  const correctPosition = options.length ? Number(input.correct_option_position) : null;
  const gradingMode = TYPES_WITH_OPTIONS.includes(input.type) ? 'auto_option' : input.grading_mode;

  const row = {
    grade: input.grade,
    subject: input.subject || 'اللغة العربية',
    term: input.term,
    unit_title: input.unit_title,
    lesson_id: input.lesson_id || null,
    lesson_title: input.lesson_title,
    branch: input.branch,
    type: input.type,
    prompt: input.prompt.trim(),
    points: input.points,
    difficulty: input.difficulty,
    skill: input.skill,
    status,
    explanation: input.explanation,
    grading_mode: gradingMode,
    correct_option_position: correctPosition,
    accepted_answers: input.accepted_answers.filter(Boolean),
    keywords: input.keywords.filter(Boolean),
    required_elements: input.required_elements.filter(Boolean),
    source_book: input.source_book,
    source_page: input.source_page,
    source_quote: quote,
    source_verified: sourceVerified,
    review_note: input.review_note,
    ...(id ? {} : { origin: 'manual' as const, created_by: actorId }),
  };

  let questionId = id;
  if (id) {
    const { error } = await s.from('question_bank').update(row).eq('id', id);
    if (error) return { ok: false, errors: [error.message] };
  } else {
    const { data, error } = await s.from('question_bank').insert(row).select('id').single();
    if (error || !data) return { ok: false, errors: [error?.message ?? 'تعذر حفظ السؤال.'] };
    questionId = data.id as string;
  }

  if (!questionId) return { ok: false, errors: ['تعذر حفظ السؤال.'] };

  if (options.length) {
    await s.from('question_bank_options').delete().eq('question_id', questionId);
    const { error: optionsError } = await s.from('question_bank_options').insert(
      options.map((label, index) => ({ question_id: questionId, position: index + 1, label })),
    );
    if (optionsError) return { ok: false, errors: [optionsError.message], id: questionId };
  } else {
    await s.from('question_bank_options').delete().eq('question_id', questionId);
  }

  await s.from('question_bank_revisions').insert({
    question_id: questionId,
    action: id ? 'update' : 'create',
    actor: actorId,
    note: id ? 'تعديل من شاشة البنك' : 'إضافة يدوية',
    before: existing ? { prompt: existing.prompt, status: existing.status } : null,
    after: { prompt: row.prompt, status, source_verified: sourceVerified },
  });

  return { ok: true, errors: [], id: questionId, warning: warning ?? (quote && !sourceVerified ? 'الاقتباس مش موجود حرفيًا في نص الدرس، فالسؤال محفوظ كغير موثّق.' : undefined) };
}

export async function setBankStatus(id: string, status: BankStatus, note: string, actorId: string | null) {
  const s = db();
  const { data: before } = await s.from('question_bank').select('status,prompt').eq('id', id).maybeSingle();
  if (!before) return { ok: false, error: 'السؤال غير موجود.' };
  if (status === 'approved') {
    const { data: row } = await s.from('question_bank').select('source_quote,source_verified,prompt,type,correct_option_position,accepted_answers,keywords,grading_mode').eq('id', id).maybeSingle();
    const record = row as any;
    if (!record) return { ok: false, error: 'السؤال غير موجود.' };
    if (!String(record.source_quote ?? '').trim()) {
      return { ok: false, error: 'لا يمكن اعتماد السؤال دون اقتباس حرفي من مصدر الدرس. أضف الاقتباس ورقم الصفحة ثم أعد التحقق.' };
    }
    if (!record.source_verified) {
      return { ok: false, error: 'الاقتباس غير موثّق في نص الدرس، فمينفعش يتعتمد قبل تصحيحه أو حذفه.' };
    }
    if (TYPES_WITH_OPTIONS.includes(record.type) && !record.correct_option_position) {
      return { ok: false, error: 'السؤال مالوش إجابة صحيحة محددة.' };
    }
  }
  const { error } = await s.from('question_bank').update({ status, review_note: note }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  await s.from('question_bank_revisions').insert({
    question_id: id,
    action: 'status',
    actor: actorId,
    note,
    before: { status: before.status },
    after: { status },
  });
  return { ok: true };
}

export async function deleteBankQuestion(id: string, actorId: string | null) {
  const s = db();
  const used = await usageCounts([id]);
  if ((used.get(id) ?? 0) > 0) {
    return { ok: false, error: 'السؤال مستخدم في امتحان محفوظ، فمينفعش يتحذف. تقدر ترفضه بدل الحذف.' };
  }
  const { data: before } = await s.from('question_bank').select('prompt,status').eq('id', id).maybeSingle();
  if (!before) return { ok: false, error: 'السؤال غير موجود.' };
  await s.from('question_bank_revisions').insert({
    question_id: id,
    action: 'delete',
    actor: actorId,
    note: 'حذف السؤال',
    before: before as any,
  });
  const { error } = await s.from('question_bank').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/**
 * استيراد أسئلة الاختبارات الحالية إلى البنك كمسودات محتاجة مراجعة.
 * لا يستورد أي سؤال بحالة «معتمد»، ومش بيكرر اللي اتسورد قبل كده (origin_ref).
 */
export async function importQuizQuestions(actorId: string | null) {
  const s = db();
  const { data: quizzes } = await s.from('quizzes').select('id,title,lesson_id,courses(title,grade,subject,branch)');
  const quizList = (quizzes ?? []) as any[];
  if (!quizList.length) return { ok: true, imported: 0, skipped: 0, message: 'مفيش اختبارات فيها أسئلة.' };
  const byId = new Map(quizList.map((quiz) => [quiz.id, quiz]));

  const questionList = await readAll('questions', 'id,quiz_id,type,prompt,topic,points,position');
  if (!questionList.length) return { ok: true, imported: 0, skipped: 0, message: 'مفيش أسئلة في الاختبارات الحالية.' };

  const options = await readAll('question_options', 'id,question_id,label,position');
  const keys = await readAll('question_keys', 'question_id,correct_option_id,accepted_answers,keywords,explanation,grading_mode,required_elements', 'question_id');
  const already = await readAll('question_bank', 'origin_ref', 'created_at');
  const existingRefs = new Set(already.map((row: any) => row.origin_ref).filter(Boolean));

  const optionsByQuestion = new Map<string, any[]>();
  for (const option of (options ?? []) as any[]) {
    const list = optionsByQuestion.get(option.question_id) ?? [];
    list.push(option);
    optionsByQuestion.set(option.question_id, list);
  }
  const keysByQuestion = new Map<string, any>(((keys ?? []) as any[]).map((key) => [key.question_id, key]));

  const rows = questionList
    .map((question) => {
      const quiz = byId.get(question.quiz_id);
      if (!quiz) return null;
      const course = Array.isArray(quiz.courses) ? quiz.courses[0] : quiz.courses;
      const opts = optionsByQuestion.get(question.id) ?? [];
      const key = keysByQuestion.get(question.id);
      const correctIndex = key?.correct_option_id ? opts.findIndex((option) => option.id === key.correct_option_id) : -1;
      const type = QUIZ_TYPE_TO_BANK[String(question.type)] ?? 'short_answer';
      return {
        grade: String(course?.grade ?? ''),
        subject: String(course?.subject ?? 'اللغة العربية'),
        unit_title: '',
        lesson_id: quiz.lesson_id ?? null,
        lesson_title: String(quiz.title ?? ''),
        branch: String(course?.branch ?? ''),
        type,
        prompt: String(question.prompt ?? ''),
        points: Number(question.points ?? 1),
        difficulty: 'medium',
        skill: String(question.topic ?? ''),
        status: 'draft' as const,
        explanation: String(key?.explanation ?? ''),
        grading_mode: key?.grading_mode ?? (TYPES_WITH_OPTIONS.includes(type as any) ? 'auto_option' : null),
        correct_option_position: correctIndex >= 0 ? correctIndex + 1 : null,
        accepted_answers: (key?.accepted_answers ?? []) as string[],
        keywords: (key?.keywords ?? []) as string[],
        required_elements: (key?.required_elements ?? []) as string[],
        source_verified: false,
        origin: 'import' as const,
        origin_ref: `quiz-question:${question.id}`,
        created_by: actorId,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row && row.grade && row.prompt))
    .filter((row) => !existingRefs.has(row.origin_ref));

  if (!rows.length) return { ok: true, imported: 0, skipped: questionList.length, message: 'مفيش أسئلة صالحة للاستيراد.' };

  const { data: inserted, error } = await s
    .from('question_bank')
    .insert(rows)
    .select('id,origin_ref,prompt,correct_option_position,type');
  if (error) return { ok: false, imported: 0, skipped: 0, message: error.message };

  const insertedList = (inserted ?? []) as any[];
  const insertedByRef = new Map(insertedList.map((row) => [row.origin_ref, row]));
  const optionRows: any[] = [];
  for (const row of rows) {
    const bank = insertedByRef.get(row.origin_ref);
    if (!bank) continue;
    const sourceQuestion = questionList.find((question) => `quiz-question:${question.id}` === row.origin_ref);
    const opts = sourceQuestion ? optionsByQuestion.get(sourceQuestion.id) ?? [] : [];
    opts.forEach((option, index) => optionRows.push({ question_id: bank.id, position: index + 1, label: option.label }));
  }
  if (optionRows.length) await s.from('question_bank_options').insert(optionRows);
  if (insertedList.length) {
    await s.from('question_bank_revisions').insert(
      insertedList.map((row) => ({ question_id: row.id, action: 'import', actor: actorId, note: 'استيراد من أسئلة الاختبارات الحالية' })),
    );
  }

  const skipped = questionList.length - insertedList.length;
  return {
    ok: true,
    imported: insertedList.length,
    skipped,
    message: `اتسورد ${insertedList.length} سؤال كمسودة محتاجة مراجعة${skipped ? `، و${skipped} كانوا موجودين قبل كده` : ''}.`,
  };
}

/** تحويل نص النموذج إلى مدخلات البنك. */
export function inputFromForm(fd: FormData): BankQuestionInput {
  const value = (key: string) => String(fd.get(key) ?? '').trim();
  const lines = (key: string) => parseLines(value(key));
  return {
    grade: value('grade'),
    subject: value('subject') || 'اللغة العربية',
    term: value('term'),
    unit_title: value('unit_title'),
    lesson_id: value('lesson_id') || null,
    lesson_title: value('lesson_title'),
    branch: value('branch'),
    type: (value('type') || 'mcq') as BankQuestionInput['type'],
    prompt: value('prompt'),
    points: Number(value('points') || 1),
    difficulty: (value('difficulty') || 'medium') as BankQuestionInput['difficulty'],
    skill: value('skill'),
    status: (value('status') || 'draft') as BankQuestionInput['status'],
    explanation: value('explanation'),
    grading_mode: value('grading_mode') || null,
    correct_option_position: value('correct_option_position') ? Number(value('correct_option_position')) : null,
    accepted_answers: lines('accepted_answers'),
    keywords: lines('keywords'),
    required_elements: lines('required_elements'),
    source_book: value('source_book'),
    source_page: value('source_page'),
    source_quote: value('source_quote'),
    source_verified: false,
    options: lines('options'),
    review_note: value('review_note'),
  };
}

export { wordOverlap };

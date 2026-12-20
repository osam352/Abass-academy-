/**
 * توثيق المصدر ومراجعة الإجابات.
 *
 * طبقتان:
 *  1) فحص محلي (بدون شبكة): هل المقطع المصدر موجود حرفيًا في نص الدرس؟ وهل الإجابة نفسها مدعومة بالمقطع؟
 *  2) مراجعة بالنموذج: نداء ثانٍ يطلب من النموذج الحكم على كل إجابة بالمقطع فقط (مؤكدة / غير مؤكدة).
 *
 * الحكم النهائي = أسوأ الحكمين. أي سؤال غير مؤكد لا يُحسب ضمن «جاهزة للنشر».
 */

import { normAr } from '@/lib/ar';
import { AiError, callWorksheetModel } from './ai';
import { QUESTION_KINDS, type Worksheet, type WorksheetQuestion } from './types';
import { buildVerificationText, verificationSystemPrompt } from './prompt';
import { parseModelJson } from './validate';

export type VerifyVerdict = { status: 'verified' | 'unverified'; reason: string };

const words = (value: string) => normAr(value).split(' ').filter((word) => word.length > 1);

function coverage(needle: string, haystack: string): number {
  const target = words(needle);
  if (!target.length) return 0;
  const pool = new Set(words(haystack));
  let hit = 0;
  for (const word of target) if (pool.has(word)) hit += 1;
  return hit / target.length;
}

/** هل المقطع موجود فعلًا في نص الدرس (حرفيًا أو بتغطية كلمات عالية)؟ */
export function quoteGrounded(quote: string, source: string): boolean {
  const q = normAr(quote);
  const s = normAr(source);
  if (!q || !s) return false;
  if (s.includes(q)) return true;
  const target = words(quote);
  if (target.length < 2) return s.includes(q);
  return coverage(quote, source) >= 0.8;
}

const HARAKAT = /[\u064B-\u0652\u0670]/;

type Letter = { letter: string; marks: string };

/** يحوّل النص إلى حروف مع حركاتها (بعد توحيد شكل الحروف وحذف التطويل). */
function toLetters(value: string): Letter[] {
  const text = String(value ?? '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/\u0640/g, '');
  const out: Letter[] = [];
  for (const char of text) {
    if (HARAKAT.test(char)) {
      if (out.length) out[out.length - 1].marks += char;
    } else if (/\s/.test(char)) {
      out.push({ letter: ' ', marks: '' });
    } else {
      out.push({ letter: char, marks: '' });
    }
  }
  return out;
}

const sortedMarks = (marks: string) => marks.split('').sort().join('');

/**
 * هل في تعارض تشكيل بين الإجابة والمقطع؟
 * التعارض = نفس الحروف، لكن حركة موجودة في الاتنين ومختلفة (مُستخرَج ≠ مُستخرِج).
 * زيادة تشكيل في الإجابة على حرف ساكن في المصدر مش تعارض.
 */
export function diacriticConflict(answer: string, quote: string): boolean {
  if (!HARAKAT.test(String(answer ?? ''))) return false;
  const A = toLetters(answer);
  const Q = toLetters(quote);
  if (!A.length || A.length > Q.length) return false;
  let matches = 0;
  let clean = 0;
  for (let start = 0; start + A.length <= Q.length; start += 1) {
    let same = true;
    for (let i = 0; i < A.length; i += 1) {
      if (Q[start + i].letter !== A[i].letter) { same = false; break; }
    }
    if (!same) continue;
    matches += 1;
    let conflict = false;
    for (let i = 0; i < A.length; i += 1) {
      const aMarks = A[i].marks;
      const qMarks = Q[start + i].marks;
      if (aMarks && qMarks && sortedMarks(aMarks) !== sortedMarks(qMarks)) { conflict = true; break; }
    }
    if (!conflict) clean += 1;
  }
  return matches > 0 && clean === 0;
}

/**
 * هل الإجابة نفسها مدعومة بالمقطع المصدر؟
 * يرفض الحالة اللي الإجابة فيها بفرق تشكيل عن المصدر (مُستخرَج بدل مُستخرِج).
 */
export function answerSupported(question: Pick<WorksheetQuestion, 'kind' | 'answer'>, quote: string): boolean {
  if (!['mcq', 'true_false', 'fill_blank', 'correct', 'short_answer'].includes(question.kind)) return true;
  if (question.kind === 'true_false') return true;
  const rawAnswer = String(question.answer ?? '').trim();
  const answer = normAr(rawAnswer);
  const text = normAr(quote);
  if (!answer || !text) return false;
  const present = text.includes(answer) || coverage(rawAnswer, quote) >= 0.8;
  if (!present) return false;
  return !diacriticConflict(rawAnswer, quote);
}

export function localVerdict(
  question: Pick<WorksheetQuestion, 'kind' | 'answer' | 'sourceQuote'>,
  sourceText: string
): VerifyVerdict {
  const quote = String(question.sourceQuote ?? '').trim();
  if (!quote) return { status: 'unverified', reason: 'مفيش مقطع مصدر متسجل للسؤال.' };
  if (sourceText.trim() && !quoteGrounded(quote, sourceText)) {
    return { status: 'unverified', reason: 'المقطع المصدر مش موجود حرفيًا في نص الدرس.' };
  }
  if (!answerSupported(question, quote)) {
    return { status: 'unverified', reason: 'الإجابة نفسها مش موجودة في المقطع المصدر.' };
  }
  return { status: 'verified', reason: '' };
}

/** يقرأ حكم النموذج: {results:[{index,status,reason}]} أو مصفوفة مباشرة. */
export function parseVerification(raw: unknown, count: number): Array<VerifyVerdict | null> {
  const list: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as any)?.results)
      ? (raw as any).results
      : Array.isArray((raw as any)?.questions)
        ? (raw as any).questions
        : [];
  const out: Array<VerifyVerdict | null> = new Array(count).fill(null);
  list.forEach((item, position) => {
    if (!item || typeof item !== 'object') return;
    const rawIndex = Number(item.index ?? item.question_index ?? item.id ?? position + 1);
    const target = Number.isFinite(rawIndex) && rawIndex >= 1 && rawIndex <= count ? rawIndex - 1 : position;
    if (target < 0 || target >= count) return;
    const value = String(item.status ?? item.verdict ?? '').trim().toLowerCase();
    const verified = value === 'verified' || value === 'مؤكدة' || value === 'مؤكد' || value === 'true';
    const unverified = value === 'unverified' || value === 'غير مؤكدة' || value === 'غير مؤكد' || value === 'false';
    if (!verified && !unverified) return;
    out[target] = { status: verified ? 'verified' : 'unverified', reason: String(item.reason ?? item.note ?? '').slice(0, 200) };
  });
  return out;
}

export function applyVerdicts(
  questions: WorksheetQuestion[],
  modelVerdicts: Array<VerifyVerdict | null> | null,
  sourceText: string
): WorksheetQuestion[] {
  return questions.map((question, index) => {
    const local = localVerdict(question, sourceText);
    const model = modelVerdicts ? modelVerdicts[index] : null;
    if (local.status === 'unverified') {
      return { ...question, verification: 'unverified' as const, verificationNote: local.reason };
    }
    if (model?.status === 'unverified') {
      return { ...question, verification: 'unverified' as const, verificationNote: model.reason || 'المراجعة شافت إن الإجابة مش مثبتة بالمقطع.' };
    }
    if (model?.status === 'verified') {
      return { ...question, verification: 'verified' as const, verificationNote: '' };
    }
    return { ...question, verification: 'unverified' as const, verificationNote: 'المراجعة الآلية مكانتش متاحة — راجع الإجابة بنفسك.' };
  });
}

export type VerifyResult = { worksheet: Worksheet; warnings: string[]; ran: boolean };

/**
 * يشغّل مرحلة المراجعة على ورقة كاملة أو على سؤال واحد.
 * فشل المراجعة لا يُفشل التوليد: كل الأسئلة تبقى «محتاجة مراجعة» مع تحذير واضح.
 */
export async function verifyWorksheet(
  worksheet: Worksheet,
  sourceText: string
): Promise<VerifyResult> {
  const grounding = (sourceText || worksheet.source.excerpt || '').trim();
  const payload = worksheet.questions.map((question, index) => ({
    index: index + 1,
    kind: QUESTION_KINDS[question.kind] ?? question.kind,
    prompt: question.prompt,
    options: question.options,
    answer: question.answer,
    quote: question.sourceQuote ?? '',
    location: question.sourceLocation ?? '',
  }));

  let modelVerdicts: Array<VerifyVerdict | null> | null = null;
  const warnings: string[] = [];
  try {
    const response = await callWorksheetModel({
      system: verificationSystemPrompt(),
      userText: buildVerificationText(grounding, payload),
      maxTokens: 3000,
      temperature: 0.1,
    });
    modelVerdicts = parseVerification(parseModelJson(response.text), worksheet.questions.length);
    if (modelVerdicts.every((verdict) => verdict === null)) {
      warnings.push('مرحلة مراجعة الإجابات ما رجّعتش نتيجة مفهومة — كل الأسئلة محتاجة مراجعة بشرية.');
      modelVerdicts = null;
    }
  } catch (error) {
    const message = error instanceof AiError ? error.message : error instanceof Error ? error.message : 'خطأ غير معروف';
    console.error('[worksheets:verify]', message.slice(0, 200));
    warnings.push('تعذّرت مرحلة مراجعة الإجابات الآلية دلوقتي — كل الأسئلة متعلَّمة «راجع ده» لحد ما تراجعها بنفسك.');
    modelVerdicts = null;
  }

  const questions = applyVerdicts(worksheet.questions, modelVerdicts, grounding);
  const needsReview = questions.filter((question) => question.verification !== 'verified').length;
  if (needsReview) {
    warnings.push(`${needsReview} سؤال محتاج مراجعة قبل النشر (${questions.length - needsReview} مؤكد).`);
  } else {
    warnings.push(`كل الأسئلة (${questions.length}) مؤكدة على المصدر.`);
  }
  return { worksheet: { ...worksheet, questions, notes: [...worksheet.notes, ...warnings] }, warnings, ran: modelVerdicts !== null };
}

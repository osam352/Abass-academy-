import { normAr } from '@/lib/ar';
import {
  QUESTION_KINDS,
  type GenerateRequest,
  type QuestionKind,
  type Worksheet,
  type WorksheetQuestion,
} from './types';
import { metaForTitle } from './prompt';

const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g;
export const stripBidi = (value: string) => String(value ?? '').replace(BIDI, '');
const clean = (value: unknown, max = 2000) =>
  stripBidi(String(value ?? '')).replace(/\s+/g, ' ').trim().slice(0, max);
const arabicDigits = (value: string) =>
  value.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** يستخرج أول كائن JSON متوازن من نص النموذج، ويتسامح مع أسوار الماركداون والفواصل الزائدة. */
export function parseModelJson(raw: string): any {
  let text = String(raw ?? '').trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = text.indexOf('{');
  if (start < 0) throw new Error('لم يرجع النموذج أي JSON.');
  let depth = 0;
  let inString = false;
  let escaped = false;
  let end = -1;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) { end = i; break; }
    }
  }
  if (end < 0) throw new Error('JSON غير مكتمل من النموذج.');
  const slice = text.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1');
  try {
    return JSON.parse(slice);
  } catch (error) {
    throw new Error(`JSON غير صالح: ${error instanceof Error ? error.message : 'خطأ'}`);
  }
}

const TRUTHY = new Set(['صح', 'صحيح', 'true', 'نعم', 'صح.']);
const FALSY = new Set(['خطا', 'خطأ', 'false', 'لا', 'غير صحيح']);

function normalizeAnswer(kind: QuestionKind, answer: string): string {
  const value = clean(answer, 600);
  if (kind !== 'true_false') return value;
  const key = normAr(arabicDigits(value)).replace(/[.،!]/g, '').trim();
  if (TRUTHY.has(key)) return 'صح';
  if (FALSY.has(key)) return 'خطأ';
  return value;
}

function dedupeKey(prompt: string): string {
  return normAr(arabicDigits(prompt))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** تشابه بسيط بالكلمات: يكشف إعادة صياغة السؤال نفسه. */
function similar(a: string, b: string): boolean {
  const A = new Set(dedupeKey(a).split(' ').filter(Boolean));
  const B = new Set(dedupeKey(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return false;
  let shared = 0;
  A.forEach((word) => { if (B.has(word)) shared += 1; });
  return shared / Math.min(A.size, B.size) >= 0.85;
}

function normalizeKind(value: unknown, allowed: QuestionKind[]): QuestionKind | null {
  const key = String(value ?? '').trim().toLowerCase();
  if ((QUESTION_KINDS as Record<string, string>)[key]) {
    const kind = key as QuestionKind;
    return allowed.includes(kind) ? kind : null;
  }
  const arabic = normAr(clean(value, 40));
  const map: Array<[RegExp, QuestionKind]> = [
    [/اختيار|متعدد|mcq/, 'mcq'],
    [/صح|خطا|true/, 'true_false'],
    [/اكمل|فراغ|fill/, 'fill_blank'],
    [/صوب|صحح|correct/, 'correct'],
    [/علل|فسر|explain/, 'explain'],
    [/مقال|essay/, 'essay'],
    [/تطبيق|application/, 'application'],
    [/قصير|short/, 'short_answer'],
  ];
  for (const [pattern, kind] of map) if (pattern.test(arabic)) return allowed.includes(kind) ? kind : null;
  return null;
}

function normalizeQuestion(raw: any, allowed: QuestionKind[], index: number): { question?: WorksheetQuestion; reason?: string } {
  const kind = normalizeKind(raw?.kind ?? raw?.type, allowed);
  if (!kind) return { reason: `نوع سؤال غير مدعوم (${clean(raw?.kind ?? raw?.type, 40) || 'فارغ'})` };
  let prompt = clean(raw?.prompt ?? raw?.question ?? raw?.text, 1200);
  if (prompt.length < 8) return { reason: 'نص السؤال قصير جدًا' };
  const options: string[] = Array.isArray(raw?.options)
    ? raw.options.map((option: unknown) => clean(option, 300)).filter(Boolean)
    : [];
  let answer = normalizeAnswer(kind, raw?.answer ?? raw?.correct_answer ?? raw?.correct);
  if (!answer) return { reason: 'سؤال بدون إجابة' };
  if (kind === 'mcq') {
    if (options.length < 3) return { reason: 'اختيار من متعدد بأقل من ثلاثة اختيارات' };
    const trimmed = options.slice(0, 5);
    const match = trimmed.find((option: string) => normAr(option) === normAr(answer))
      ?? trimmed.find((option: string) => normAr(option).includes(normAr(answer)) || normAr(answer).includes(normAr(option)));
    if (!match) return { reason: 'إجابة الاختيار من متعدد غير موجودة ضمن الاختيارات' };
    answer = match;
    options.splice(0, options.length, ...trimmed);
  }
  if (kind === 'fill_blank' && !/(\.{3,}|…|_{3,}|\(\s*\))/.test(prompt)) prompt = `${prompt.replace(/[.،]\s*$/, '')} ...........`;
  const accepted = Array.isArray(raw?.accepted_answers)
    ? raw.accepted_answers.map((value: unknown) => clean(value, 300)).filter(Boolean).slice(0, 6)
    : [];
  const marksValue = Number(arabicDigits(clean(raw?.marks ?? raw?.points ?? 1, 12)));
  const marks = Number.isFinite(marksValue) && marksValue > 0 ? Math.min(50, marksValue) : 1;
  const difficultyRaw = String(raw?.difficulty ?? '').trim().toLowerCase();
  const difficulty = (['easy', 'medium', 'hard'] as const).includes(difficultyRaw as any)
    ? (difficultyRaw as 'easy' | 'medium' | 'hard')
    : 'medium';
  const answerLinesValue = Number(arabicDigits(clean(raw?.answer_lines ?? raw?.lines ?? '', 8)));
  const answerLines = Number.isFinite(answerLinesValue) && answerLinesValue > 0 ? Math.min(20, Math.round(answerLinesValue)) : 0;
  return {
    question: {
      id: `q-${index + 1}-${Math.random().toString(36).slice(2, 8)}`,
      kind,
      prompt,
      options,
      answer,
      accepted,
      explanation: clean(raw?.explanation ?? raw?.reason, 600),
      marks,
      difficulty,
      topic: clean(raw?.topic, 120),
      sourceQuote: clean(raw?.source_quote ?? raw?.sourceQuote ?? raw?.quote, 600),
      sourceLocation: clean(raw?.source_location ?? raw?.sourceLocation ?? raw?.location, 200),
      answerLines,
    },
  };
}

/** يوزّع الدرجات لتساوي المجموع المطلوب بالضبط، مع الحفاظ على ترتيب الأسئلة. */
export function distributeMarks(questions: WorksheetQuestion[], total: number): WorksheetQuestion[] {
  if (!questions.length) return questions;
  const target = Math.max(0.5, Math.round(total * 2) / 2);
  const sum = questions.reduce((acc, question) => acc + question.marks, 0);
  if (!sum) return questions.map((question) => ({ ...question, marks: Math.round((target / questions.length) * 2) / 2 }));
  const scaled = questions.map((question) => Math.max(0.5, Math.round((question.marks / sum) * target * 2) / 2));
  let diff = Math.round((target - scaled.reduce((acc, value) => acc + value, 0)) * 2) / 2;
  let guard = 0;
  while (Math.abs(diff) >= 0.5 && guard < 200) {
    const index = diff > 0 ? scaled.indexOf(Math.max(...scaled)) : scaled.indexOf(Math.max(...scaled));
    if (diff > 0) scaled[index] = Math.round((scaled[index] + 0.5) * 2) / 2;
    else scaled[index] = Math.max(0.5, Math.round((scaled[index] - 0.5) * 2) / 2);
    diff = Math.round((target - scaled.reduce((acc, value) => acc + value, 0)) * 2) / 2;
    guard += 1;
  }
  return questions.map((question, index) => ({ ...question, marks: scaled[index] }));
}

export type NormalizeResult = { worksheet: Worksheet; warnings: string[] };

export function normalizeWorksheet(raw: any, req: GenerateRequest, model: string): NormalizeResult {
  const warnings: string[] = [];
  const allowed = req.settings.kinds.length ? req.settings.kinds : (['mcq'] as QuestionKind[]);
  const rawQuestions = Array.isArray(raw?.questions) ? raw.questions : [];
  if (!rawQuestions.length) throw new Error('لم يرجع النموذج أي أسئلة.');
  const kept: WorksheetQuestion[] = [];
  const dropped: string[] = [];
  rawQuestions.forEach((item: any, index: number) => {
    const { question, reason } = normalizeQuestion(item, allowed, kept.length);
    if (!question) { dropped.push(reason ?? 'سؤال غير صالح'); return; }
    if (kept.some((existing) => dedupeKey(existing.prompt) === dedupeKey(question.prompt) || similar(existing.prompt, question.prompt))) {
      dropped.push('سؤال مكرر');
      return;
    }
    kept.push(question);
    void index;
  });
  if (!kept.length) throw new Error(`كل الأسئلة رُفضت (${dropped.slice(0, 3).join('، ')}).`);
  const wanted = req.mode === 'single' ? 1 : Math.max(1, Math.min(40, Math.round(req.settings.count) || 10));
  const finalQuestions = distributeMarks(kept.slice(0, wanted), req.settings.totalMarks);
  if (kept.length < wanted) warnings.push(`النموذج أنتج ${kept.length} سؤالًا بدل ${wanted} — أضف أسئلة يدويًا أو أعد التوليد.`);
  if (dropped.length) warnings.push(`تم استبعاد ${dropped.length} سؤالًا غير صالح (${Array.from(new Set(dropped)).slice(0, 3).join('، ')}).`);
  const sum = finalQuestions.reduce((acc, question) => acc + question.marks, 0);
  if (Math.abs(sum - req.settings.totalMarks) > 0.01) warnings.push(`مجموع الدرجات ${sum} بدل ${req.settings.totalMarks}.`);
  const title = clean(raw?.title, 160) || metaForTitle(req.meta, req.settings);
  return {
    worksheet: {
      meta: { ...req.meta, title },
      settings: { ...req.settings, count: finalQuestions.length },
      questions: finalQuestions,
      source: {
        mode: req.source.images?.length ? 'files' : 'text',
        excerpt: clean(raw?.source_text, 1500),
        files: req.source.files ?? [],
        pages: req.source.pages ?? 0,
        chars: (req.source.text ?? '').length,
      },
      generatedAt: new Date().toISOString(),
      model,
      notes: warnings,
    },
    warnings,
  };
}

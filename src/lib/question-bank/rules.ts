/** قواعد بنك الأسئلة: تحقق، تطبيع، تشابه، وحالات المراجعة. دوال خالصة بلا شبكة. */

import { GRADES, normAr } from '@/lib/ar';
import {
  BANK_BRANCHES,
  BANK_DIFFICULTIES,
  BANK_GRADING_MODES,
  BANK_STATUSES,
  BANK_TYPES,
  TYPES_WITH_OPTIONS,
  type BankQuestionInput,
  type BankStatus,
  type BankType,
} from './types';

export const words = (value: string) => normAr(value).split(' ').filter((word) => word.length > 1);

/** نسبة الكلمات المشتركة بين نصين — نفس حساب دالة bank_word_overlap في قاعدة البيانات. */
export function wordOverlap(a: string, b: string): number {
  const wa = new Set(words(a));
  const wb = new Set(words(b));
  if (!wa.size || !wb.size) return 0;
  let shared = 0;
  for (const word of wa) if (wb.has(word)) shared += 1;
  return shared / Math.max(wa.size, wb.size);
}

export const isSamePrompt = (a: string, b: string) => normAr(a) === normAr(b);

export const parseLines = (value: string) =>
  String(value ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

export const defaultOptionsFor = (type: BankType): string[] => (type === 'true_false' ? ['صح', 'خطأ'] : []);

/** تعديل سؤال معتمد يرجّعه للمراجعة، والمرفوض يرجع مسودة. */
export function statusAfterEdit(status: BankStatus): BankStatus {
  if (status === 'approved') return 'in_review';
  if (status === 'rejected') return 'draft';
  return status;
}

export function nextStatuses(status: BankStatus): BankStatus[] {
  if (status === 'draft') return ['in_review', 'approved', 'rejected'];
  if (status === 'in_review') return ['approved', 'rejected', 'draft'];
  if (status === 'approved') return ['in_review', 'rejected'];
  return ['draft', 'in_review'];
}

const text = (value: unknown) => String(value ?? '').trim();

/** أخطاء الإدخال بالعربية. قائمة فاضية = صالح للحفظ. */
export function validateBankQuestion(input: BankQuestionInput): string[] {
  const errors: string[] = [];
  const prompt = text(input.prompt);
  if (prompt.length < 2) errors.push('اكتب نص السؤال (حرفان على الأقل).');
  if (prompt.length > 4000) errors.push('نص السؤال أطول من المسموح (٤٠٠٠ حرف).');
  if (!GRADES.includes(input.grade as (typeof GRADES)[number])) errors.push('اختر صفًا صحيحًا.');
  if (!(input.type in BANK_TYPES)) errors.push('اختر نوع سؤال صحيحًا.');
  if (!(input.difficulty in BANK_DIFFICULTIES)) errors.push('اختر مستوى صعوبة صحيحًا.');
  if (!(input.status in BANK_STATUSES)) errors.push('حالة السؤال غير معروفة.');
  if (!Number.isFinite(input.points) || input.points <= 0 || input.points > 100) errors.push('درجة السؤال يجب أن تكون بين ٠ و١٠٠.');
  if (input.branch && !(BANK_BRANCHES as readonly string[]).includes(input.branch)) errors.push('فرع المادة غير معروف.');
  if (input.grading_mode && !(input.grading_mode in BANK_GRADING_MODES)) errors.push('طريقة التصحيح غير معروفة.');

  const options = input.options.map(text).filter(Boolean);
  if (TYPES_WITH_OPTIONS.includes(input.type)) {
    if (options.length < 2) errors.push('سؤال الاختيار أو الصح والخطأ يحتاج اختيارين على الأقل.');
    const position = Number(input.correct_option_position);
    if (!Number.isInteger(position) || position < 1 || position > options.length) {
      errors.push('حدد رقم الإجابة الصحيحة من بين الاختيارات.');
    }
  } else if (!input.accepted_answers.filter(Boolean).length && !input.keywords.filter(Boolean).length && input.grading_mode !== 'manual') {
    errors.push('أضف إجابة مقبولة أو كلمة مفتاحية أو اختر المراجعة اليدوية.');
  }
  if (input.grading_mode === 'auto_exact' && !input.accepted_answers.filter(Boolean).length) {
    errors.push('التصحيح بالمطابقة يحتاج إجابة مقبولة واحدة على الأقل.');
  }
  if (input.grading_mode === 'auto_elements' && !input.required_elements.filter(Boolean).length) {
    errors.push('التصحيح بالعناصر يحتاج عنصرًا واحدًا على الأقل.');
  }
  return errors;
}

/** محتوى ثابت للسؤال يُحفظ مع الامتحان وقت النشر (نسخة لا تتغير بعد كده). */
export function bankSnapshotContent(row: BankQuestionInput & { id: string }) {
  return {
    bank_question_id: row.id,
    prompt: row.prompt,
    type: row.type,
    branch: row.branch,
    grade: row.grade,
    lesson_title: row.lesson_title,
    points: row.points,
    difficulty: row.difficulty,
    options: row.options,
    correct_option_position: row.correct_option_position,
    accepted_answers: row.accepted_answers,
    keywords: row.keywords,
    required_elements: row.required_elements,
    grading_mode: row.grading_mode,
    explanation: row.explanation,
    source_book: row.source_book,
    source_page: row.source_page,
    source_quote: row.source_quote,
    captured_at: new Date().toISOString(),
  };
}

export const emptyQuestion = (): BankQuestionInput => ({
  grade: GRADES[8] ?? GRADES[0],
  subject: 'اللغة العربية',
  term: '',
  unit_title: '',
  lesson_id: null,
  lesson_title: '',
  branch: '',
  type: 'mcq',
  prompt: '',
  points: 1,
  difficulty: 'medium',
  skill: '',
  status: 'draft',
  explanation: '',
  grading_mode: null,
  correct_option_position: null,
  accepted_answers: [],
  keywords: [],
  required_elements: [],
  source_book: 'كتاب الوزارة',
  source_page: '',
  source_quote: '',
  source_verified: false,
  options: [],
  review_note: '',
});

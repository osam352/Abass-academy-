/**
 * منطق مسار المذاكرة داخل الدرس: تقسيم أسئلة البنك المعتمدة إلى مراحل متدرجة،
 * وتصحيح الإجابات على السيرفر. الملف نقي (بدون شبكة) عشان يسهل اختباره.
 */

export type StudyType = 'mcq' | 'true_false' | 'fill_blank';

export type StudyQuestion = {
  id: string;
  type: StudyType;
  prompt: string;
  options: string[];
  points: number;
};

export type StudyStageKey = 'easy' | 'medium' | 'hard';

export type StudyStage = {
  key: StudyStageKey;
  title: string;
  hint: string;
  questions: StudyQuestion[];
};

export const STAGE_LABELS: Record<StudyStageKey, { title: string; hint: string }> = {
  easy: { title: 'سهل', hint: 'صح أم خطأ — تعرف المعلومة وتقرر' },
  medium: { title: 'متوسط', hint: 'أكمل — تستدعي المصطلح من النص' },
  hard: { title: 'صعب', hint: 'اختيار من متعدد — تفاضل بين أربعة' },
};

/**
 * ترتيب المرحلة من نوع السؤال: التعرف (صح/خطأ) ← الاستدعاء (أكمل) ← المفاضلة (اختيار).
 * البنك بيسجّل كل أسئلة الدرس «متوسط»، فبنستخدم نوع السؤال كتدرّج حقيقي بدل رقم مش موجود.
 */
export function stageOf(type: string): StudyStageKey {
  if (type === 'true_false') return 'easy';
  if (type === 'fill_blank') return 'medium';
  return 'hard';
}

export function buildStages(rows: StudyQuestion[]): StudyStage[] {
  const buckets: Record<StudyStageKey, StudyQuestion[]> = { easy: [], medium: [], hard: [] };
  for (const row of rows) buckets[stageOf(row.type)].push(row);
  return (['easy', 'medium', 'hard'] as StudyStageKey[])
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, ...STAGE_LABELS[key], questions: buckets[key] }));
}

/** تطبيع عربي للمقارنة: يشيل التشكيل والعلامات ويوحّد المسافات. */
export function normalizeAnswer(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u061c]/g, '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

export type AnswerKey = {
  id: string;
  type: StudyType;
  correctOptionPosition: number | null;
  options: string[];
  accepted: string[];
  explanation: string;
  quote: string;
};

export type CheckResult = {
  id: string;
  correct: boolean;
  expected: string;
  explanation: string;
  quote: string;
};

export function checkAnswers(keys: AnswerKey[], answers: Record<string, string>): CheckResult[] {
  return keys.map((key) => {
    const given = normalizeAnswer(answers[key.id]);
    let correct = false;
    let expected = '';
    if (key.type === 'fill_blank') {
      expected = key.accepted[0] ?? '';
      const pool = [expected, ...key.accepted].filter(Boolean).map(normalizeAnswer);
      correct = given.length > 0 && pool.includes(given);
    } else {
      const position = Number(key.correctOptionPosition) || 1;
      expected = key.options[position - 1] ?? '';
      correct = given.length > 0 && normalizeAnswer(expected) === given;
    }
    return { id: key.id, correct, expected, explanation: key.explanation, quote: key.quote };
  });
}

/** نسبة الإنجاز = نسبة الأسئلة اللي اتخطّت (صح من أول مرة أو بعد الإعادة). */
export function completion(questionIds: string[], passed: Record<string, boolean>): number {
  if (!questionIds.length) return 0;
  const done = questionIds.filter((id) => passed[id]).length;
  return Math.round((done / questionIds.length) * 100);
}

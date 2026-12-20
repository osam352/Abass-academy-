import { QUESTION_KINDS, WORKSHEET_TYPES, type Worksheet, type WorksheetQuestion } from './types';

export const COPYRIGHT_MD = '© عباس أكاديمي — ممنوع إعادة النشر';

const AR_ORDINALS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
  'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

export const ordinal = (index: number) => AR_ORDINALS[index] ?? String(index + 1);

const marksLabel = (value: number) => {
  const rounded = Math.round(value * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.0', '');
};

export function questionHeading(question: WorksheetQuestion, index: number): string {
  const kind = QUESTION_KINDS[question.kind] ?? 'سؤال';
  return `السؤال ${ordinal(index)}: ${kind} (${marksLabel(question.marks)} درجة)`;
}

const ANSWER_LINES = '..........................................................................................................';

/** نسخة الطالب — بلا أي إجابة. */
export function toStudentMarkdown(worksheet: Worksheet): string {
  const { meta, settings, questions } = worksheet;
  const lines: string[] = [];
  lines.push(`# ${WORKSHEET_TYPES[settings.type]} — ${meta.lesson || meta.branch}`);
  lines.push('');
  lines.push('**ABASS ACADEMY — الأستاذ أسامة عباس**');
  lines.push('');
  lines.push('| الصف | المادة | الزمن | الدرجة النهائية |');
  lines.push('| --- | --- | --- | --- |');
  lines.push(`| ${meta.grade} | ${meta.subject} — ${meta.branch} | ${settings.minutes} دقيقة | ${marksLabel(settings.totalMarks)} |`);
  lines.push('');
  lines.push('اسم الطالب: ..................................................  الفصل: ....................  التاريخ: ....................');
  lines.push('');
  lines.push('---');
  questions.forEach((question, index) => {
    lines.push('');
    lines.push(`### ${questionHeading(question, index)}`);
    lines.push('');
    lines.push(question.prompt);
    if (question.options.length) {
      lines.push('');
      question.options.forEach((option, optionIndex) => {
        lines.push(`${['أ', 'ب', 'ج', 'د', 'هـ'][optionIndex] ?? optionIndex + 1}) ${option}`);
      });
    }
    const spaceLines = question.answerLines || (question.kind === 'essay' || question.kind === 'application' ? 4 : question.kind === 'explain' || question.kind === 'short_answer' || question.kind === 'correct' ? 2 : 0);
    if (settings.answerSpace !== 'none' && spaceLines > 0) {
      lines.push('');
      for (let i = 0; i < spaceLines; i += 1) lines.push(ANSWER_LINES);
    }
  });
  lines.push('');
  lines.push('---');
  lines.push('**انتهت الورقة — بالتوفيق والنجاح**');
  lines.push('');
  lines.push(COPYRIGHT_MD);
  return lines.join('\n');
}

/** نموذج الإجابة — للمعلم فقط. */
export function toAnswerKeyMarkdown(worksheet: Worksheet): string {
  const { meta, settings, questions } = worksheet;
  const lines: string[] = [];
  lines.push(`# نموذج الإجابة — ${WORKSHEET_TYPES[settings.type]}: ${meta.lesson || meta.branch}`);
  lines.push('');
  lines.push(`**${meta.grade} — ${meta.subject} — ${meta.branch} — الزمن ${settings.minutes} دقيقة — الدرجة النهائية ${marksLabel(settings.totalMarks)}**`);
  lines.push('');
  lines.push('| السؤال | النوع | الدرجة |');
  lines.push('| --- | --- | --- |');
  questions.forEach((question, index) => {
    lines.push(`| ${ordinal(index)} | ${QUESTION_KINDS[question.kind] ?? question.kind} | ${marksLabel(question.marks)} |`);
  });
  lines.push('');
  lines.push('---');
  questions.forEach((question, index) => {
    lines.push('');
    lines.push(`### ${questionHeading(question, index)}`);
    lines.push('');
    lines.push(`**نص السؤال:** ${question.prompt}`);
    if (question.options.length) {
      lines.push('');
      lines.push(`**الاختيارات:** ${question.options.map((option, optionIndex) => `${['أ', 'ب', 'ج', 'د', 'هـ'][optionIndex] ?? optionIndex + 1}) ${option}`).join(' / ')}`);
    }
    lines.push('');
    lines.push(`**الإجابة الصحيحة:** ${question.answer}`);
    if (question.accepted.length && question.kind !== 'mcq' && question.kind !== 'true_false') {
      lines.push('');
      lines.push(`**صيغ أخرى مقبولة:** ${question.accepted.join(' / ')}`);
    }
    if (question.explanation) {
      lines.push('');
      lines.push(`**تفسير الإجابة:** ${question.explanation}`);
    }
    if (question.sourceQuote) {
      lines.push('');
      lines.push(`**المقطع المصدر:** «${question.sourceQuote}»${question.sourceLocation ? ` — ${question.sourceLocation}` : ''}`);
    }
    if (question.verification !== 'verified') {
      lines.push('');
      lines.push(`**حالة المراجعة:** محتاج مراجعة${question.verificationNote ? ` — ${question.verificationNote}` : ''}`);
    }
  });
  const needsReview = questions.filter((question) => question.verification !== 'verified').length;
  lines.push('');
  lines.push('---');
  lines.push(`**حالة التوثيق:** ${questions.length - needsReview} من ${questions.length} إجابة مؤكدة على نص الدرس${needsReview ? ` — ${needsReview} محتاج مراجعة` : ''}`);
  lines.push(`**توزيع الدرجات:** ${questions.map((question, index) => `${ordinal(index)} = ${marksLabel(question.marks)}`).join(' · ')} — **المجموع: ${marksLabel(questions.reduce((sum, question) => sum + question.marks, 0))}**`);
  lines.push('');
  lines.push(COPYRIGHT_MD);
  return lines.join('\n');
}

/** حمولة كاملة بصيغة JSON تُخزَّن للمعلم فقط (لإعادة الفتح والتعديل). */
export function toWorksheetPayload(worksheet: Worksheet): string {
  return JSON.stringify({ version: 1, worksheet }, null, 1);
}

export function parseWorksheetPayload(raw: string): Worksheet | null {
  try {
    const parsed = JSON.parse(raw);
    const worksheet = parsed?.worksheet ?? parsed;
    if (!worksheet?.questions?.length || !worksheet?.meta) return null;
    return worksheet as Worksheet;
  } catch {
    return null;
  }
}

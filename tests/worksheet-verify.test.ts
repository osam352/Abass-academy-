import { describe, expect, it } from 'vitest';
import { applyVerdicts, answerSupported, localVerdict, parseVerification, quoteGrounded } from '@/lib/worksheets/verify';
import type { WorksheetQuestion } from '@/lib/worksheets/types';

const base: WorksheetQuestion = {
  id: 'q-1',
  kind: 'mcq',
  prompt: 'يُصاغ اسم الفاعل من الفعل غير الثلاثي (استخرج) على وزن:',
  options: ['مُستخرَج', 'مُستخرِج', 'يستخرج'],
  answer: 'مُستخرِج',
  accepted: [],
  explanation: '',
  marks: 2,
  difficulty: 'medium',
  topic: 'الصياغة',
  answerLines: 0,
};

const source = `صياغته:
٢) من الفعل غير الثلاثي: على وزن مضارعه المبني للمعلوم مع إبدال حرف المضارعة ميمًا مضمومة وكسر ما قبل الآخر، مثل: استخرج ← مُستخرِج، اجتهد ← مُجتهِد.`;

describe('توثيق المصدر', () => {
  it('يقبل مقطعًا منسوخًا حرفيًا من الدرس', () => {
    expect(quoteGrounded('استخرج ← مُستخرِج', source)).toBe(true);
  });

  it('يرفض إعادة الصياغة حتى لو كانت معظم كلماتها موجودة في الدرس', () => {
    expect(quoteGrounded('من الفعل غير الثلاثي على وزن مضارعه المبني للمعلوم', source)).toBe(false);
  });

  it('يرفض مقطعًا غير موجود في الدرس', () => {
    expect(quoteGrounded('اسم الفاعل يُصاغ من الفعل المبني للمجهول', source)).toBe(false);
  });

  it('يرفض إجابة غير مذكورة في المقطع', () => {
    expect(answerSupported({ kind: 'mcq', answer: 'مُستخرَج' }, 'استخرج ← مُستخرِج')).toBe(false);
    expect(answerSupported({ kind: 'mcq', answer: 'مُستخرِج' }, 'استخرج ← مُستخرِج')).toBe(true);
  });

  it('يعلّم السؤال اللي إجابته مخالفة للمقطع كغير مؤكد', () => {
    const wrong = { ...base, answer: 'مُستخرَج', sourceQuote: 'استخرج ← مُستخرِج' };
    const right = { ...base, sourceQuote: 'استخرج ← مُستخرِج' };
    expect(localVerdict(wrong, source).status).toBe('unverified');
    expect(localVerdict(right, source).status).toBe('verified');
  });

  it('مش بيعلّم الإجابة الصح لمجرد زيادة تشكيل على حرف مد', () => {
    const quote = '١) من الفعل الثلاثي: على وزن (فاعِل)، مثل: كتب ← كاتِب';
    expect(answerSupported({ kind: 'mcq', answer: 'فَاعِل' }, quote)).toBe(true);
    expect(answerSupported({ kind: 'short_answer', answer: 'كاتِب' }, quote)).toBe(true);
  });

  it('يعلّم السؤال اللي مالوش مقطع مصدر كغير مؤكد', () => {
    expect(localVerdict({ ...base, sourceQuote: '' }, source).status).toBe('unverified');
  });
});

describe('قراءة حكم المراجعة', () => {
  it('يقرأ النتائج حسب رقم السؤال', () => {
    const verdicts = parseVerification({ results: [
      { index: 2, status: 'verified', reason: '' },
      { index: 1, status: 'unverified', reason: 'المقطع لا يثبت الإجابة' },
    ] }, 2);
    expect(verdicts[0]?.status).toBe('unverified');
    expect(verdicts[1]?.status).toBe('verified');
  });

  it('يرفض الحكم لو الإجابة مخالفة للمقطع حتى لو النموذج قال مؤكدة', () => {
    const wrong = { ...base, answer: 'مُستخرَج', sourceQuote: 'استخرج ← مُستخرِج' };
    const [applied] = applyVerdicts([wrong], [{ status: 'verified', reason: '' }], source);
    expect(applied.verification).toBe('unverified');
  });

  it('يعتبر السؤال غير مؤكد لو مرحلة المراجعة ما اشتغلتش', () => {
    const [applied] = applyVerdicts([{ ...base, sourceQuote: 'استخرج ← مُستخرِج' }], null, source);
    expect(applied.verification).toBe('unverified');
  });
});

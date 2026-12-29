import { describe, expect, it } from 'vitest';
import { buildStages, checkAnswers, completion, normalizeAnswer, stageOf } from '../src/lib/study/path';

const q = (id: string, type: any, options: string[] = []) => ({ id, type, prompt: 'سؤال ' + id, options, points: 2 });

describe('مسار المذاكرة', () => {
  it('يرتب المراحل من النوع: صح/خطأ ثم أكمل ثم اختيار', () => {
    expect(stageOf('true_false')).toBe('easy');
    expect(stageOf('fill_blank')).toBe('medium');
    expect(stageOf('mcq')).toBe('hard');
  });

  it('يبني المراحل بالترتيب ويستبعد الفاضي', () => {
    const stages = buildStages([q('a', 'mcq', ['١', '٢']), q('b', 'true_false', ['صح', 'خطأ'])]);
    expect(stages.map((stage) => stage.key)).toEqual(['easy', 'hard']);
    expect(stages[0].questions).toHaveLength(1);
  });

  it('يطبّع العربية: تشكيل وهمزات وتاء مربوطة', () => {
    expect(normalizeAnswer('  الإجَابَة ')).toBe(normalizeAnswer('الاجابه'));
  });

  it('يصحح اختيار من متعدد وصح وخطأ وأكمل', () => {
    const keys = [
      { id: 'm', type: 'mcq' as const, correctOptionPosition: 2, options: ['أ', 'ب'], accepted: [], explanation: '', quote: '' },
      { id: 't', type: 'true_false' as const, correctOptionPosition: 1, options: ['صح', 'خطأ'], accepted: [], explanation: '', quote: '' },
      { id: 'f', type: 'fill_blank' as const, correctOptionPosition: null, options: [], accepted: ['الري الحديث'], explanation: '', quote: '' },
    ];
    const results = checkAnswers(keys, { m: 'ب', t: 'خطأ', f: 'الري الحديث.' });
    expect(results.map((result) => result.correct)).toEqual([true, false, true]);
    expect(results[1].expected).toBe('صح');
  });

  it('يحسب نسبة الإنجاز', () => {
    expect(completion(['a', 'b', 'c', 'd'], { a: true, b: true })).toBe(50);
    expect(completion([], {})).toBe(0);
  });
});

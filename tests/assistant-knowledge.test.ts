import { describe, expect, it } from 'vitest';
import { buildLessonReply, findDictionaryAnswer } from '../src/lib/assistant-knowledge';

describe('local Arabic assistant knowledge', () => {
  it('answers dictionary meaning questions from verified entries', () => {
    const answer = findDictionaryAnswer('ما معنى الأمانة؟');
    expect(answer).toContain('حفظ الحقوق');
    expect(answer).toContain('الأمانة');
  });

  it('answers morphology questions using available fields only', () => {
    const answer = findDictionaryAnswer('ما جمع الكتاب؟');
    expect(answer).toContain('كُتُب');
  });

  it('does not invent an unknown dictionary meaning', () => {
    const answer = findDictionaryAnswer('ما معنى كلمة غيرمعروفة؟');
    expect(answer).toContain('لم أجد الكلمة المطلوبة');
  });

  it('does not create a lesson explanation when no lesson is found', () => {
    expect(buildLessonReply([])).toContain('لم أجد درسًا منشورًا');
  });

  it('uses the best matched lesson instead of dumping multiple lessons', () => {
    const answer = buildLessonReply([
      { title: 'الفاعل', description: 'شرح محفوظ', ruleText: 'قاعدة محفوظة', body: '', courseTitle: 'النحو', grade: 'الصف الثالث الإعدادي' },
      { title: 'درس آخر', description: 'محتوى آخر', ruleText: '', body: '', courseTitle: 'النحو', grade: 'الصف الثالث الإعدادي' }
    ]);
    expect(answer).toContain('الفاعل');
    expect(answer).not.toContain('درس آخر');
  });
});
